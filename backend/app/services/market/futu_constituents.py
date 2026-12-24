"""Index constituents via Futu plate-stock / stock-screen + snapshot.

Parity with TS lib/market/providers/futu-constituents.ts (Futu-first;
soft empty when unconfigured / upstream fails).
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any

from app.core.redis_client import cache_get, cache_set
from app.services.market.futu_http import futu_configured, futu_request, futu_request_page
from app.services.market.symbols import normalize_symbol

log = logging.getLogger(__name__)

PAGE_SIZE = 50
SNAPSHOT_CHUNK = 400
FIRST_PAGE_TTL = 30

INDEX_FUTU: dict[str, str] = {
    "SPX": "US..SPX",
    "IXIC": "US..IXIC",
    "DJI": "US..DJI",
    "HSI": "HK.800000",
    "HSTECH": "HK.800100",
    "HSCEI": "HK.800150",
    "SSEC": "SH.000001",
    "SZI": "SZ.399001",
    "CHINEXT": "SZ.399006",
    "000001.SH": "SH.000001",
    "399001.SZ": "SZ.399001",
    "399006.SZ": "SZ.399006",
}

_CN_INDEX_RE = re.compile(r"^(000001\.SH|399001\.SZ|399006\.SZ)$", re.I)


def is_market_index_symbol(symbol: str) -> bool:
    s = symbol.upper().strip()
    return s in INDEX_FUTU or bool(_CN_INDEX_RE.match(s))


def constituents_cache_key(symbol: str, asset_type: str) -> str:
    return f"futu:constituents:v4:{symbol.upper().strip()}:{asset_type}"


def _finite(v: Any) -> float | None:
    if v is None or v == "":
        return None
    try:
        n = float(v)
    except (TypeError, ValueError):
        return None
    return n if n == n else None


def _positive(v: Any) -> float | None:
    n = _finite(v)
    return n if n is not None and n > 0 else None


def _cn_plate_code(symbol: str) -> str | None:
    futu_index = INDEX_FUTU.get(symbol.upper().strip())
    if not futu_index:
        return None
    if futu_index.startswith("SH.") or futu_index.startswith("SZ."):
        return futu_index
    return None


def _screen_body(symbol: str, asset_type: str) -> dict[str, Any]:
    upper = symbol.upper().strip()
    futu_index = INDEX_FUTU.get(upper)
    if asset_type == "hk" and futu_index and futu_index.startswith("HK."):
        try:
            index_id = int(futu_index[3:])
        except ValueError:
            index_id = 0
        if index_id > 0:
            return {
                "screen_queries": [
                    {
                        "simple_field_query": {
                            "simple_field": 3,
                            "screen_value_list": [index_id],
                        }
                    }
                ]
            }
    market = 1 if asset_type == "hk" else 3 if asset_type == "cn" else 2
    return {
        "screen_queries": [
            {
                "simple_field_query": {
                    "simple_field": 1,
                    "screen_value_list": [market],
                }
            },
            {
                "simple_property_query": {
                    "property": {"name": 2201},
                    "lower": {"value": 1000, "includes": True},
                }
            },
        ]
    }


async def _fetch_plate_page(
    plate_code: str,
    cursor: str,
    store: dict[str, Any] | None,
) -> dict[str, Any]:
    result = await futu_request_page(
        "GET",
        "/api/v1.0/quote/plate-stock",
        query={
            "plate_code": plate_code,
            "limit": PAGE_SIZE,
            **({"next_key": cursor} if cursor else {}),
        },
        store=store,
    )
    data = result.get("data") or {}
    stock_list = data.get("stock_list") or []
    items = []
    for row in stock_list:
        code = row.get("code")
        if not code:
            continue
        t = str(row.get("stock_type") or "STOCK").upper()
        if t not in {"STOCK", "EQTY", ""}:
            continue
        items.append(
            {
                "code": code,
                "name": row.get("sc_name") or row.get("stock_name") or row.get("name"),
                "sc_name": row.get("sc_name"),
                "tc_name": row.get("tc_name"),
            }
        )
    next_key = result.get("nextKey")
    if not result.get("hasMore") or not next_key or next_key == "-1":
        next_key = None
    return {
        "items": items,
        "nextKey": next_key,
        "hasMore": bool(next_key),
        "total": result.get("total") or len(items),
    }


async def _fetch_screen_page(
    symbol: str,
    asset_type: str,
    cursor: str,
    store: dict[str, Any] | None,
) -> dict[str, Any]:
    body = {
        "limit": PAGE_SIZE,
        **_screen_body(symbol, asset_type),
        **({"next_key": cursor} if cursor else {}),
        "sort": {
            "direction": 2,
            "cumulative_property": {"name": 3102, "days": 1},
        },
    }
    result = await futu_request_page(
        "POST",
        "/api/v1.0/quote/stock-screen",
        body=body,
        store=store,
    )
    data = result.get("data") or {}
    items = data.get("items") or []
    next_key = result.get("nextKey")
    if not result.get("hasMore") or not next_key or next_key == "-1":
        next_key = None
    return {
        "items": items,
        "nextKey": next_key,
        "hasMore": bool(next_key),
        "total": result.get("total") or len(items),
    }


async def _fetch_snapshots(
    codes: list[str],
    store: dict[str, Any] | None,
) -> dict[str, dict[str, Any]]:
    by_code: dict[str, dict[str, Any]] = {}
    unique = [c for c in dict.fromkeys(codes) if c]
    for i in range(0, len(unique), SNAPSHOT_CHUNK):
        chunk = unique[i : i + SNAPSHOT_CHUNK]
        try:
            data = await futu_request(
                "POST",
                "/api/v1.0/quote/snapshot",
                body={"code_list": chunk},
                store=store,
            )
            for row in (data or {}).get("snapshot_list") or []:
                code = row.get("code")
                if code:
                    by_code[code] = row
        except Exception as exc:  # noqa: BLE001
            log.warning("[futu-constituents] snapshot: %s", str(exc)[:160])
    return by_code


def _map_row(
    item: dict[str, Any],
    snap: dict[str, Any] | None,
    asset_type: str,
) -> dict[str, Any] | None:
    raw_code = str(item.get("code") or "").strip()
    if not raw_code:
        return None
    price = _positive((snap or {}).get("last_price")) or 0.0
    prev_close = _positive((snap or {}).get("prev_close_price"))
    percent = (
        ((price - prev_close) / prev_close) * 100
        if price > 0 and prev_close and prev_close > 0
        else 0.0
    )
    five_min = _positive((snap or {}).get("close_price_5min"))
    eps = _finite((snap or {}).get("earning_per_share")) or 0.0
    dividend = _positive((snap or {}).get("dividend_ttm"))
    name = (
        str(
            item.get("sc_name")
            or (snap or {}).get("sc_name")
            or item.get("name")
            or (snap or {}).get("name")
            or ""
        ).strip()
        or raw_code
    )
    return {
        "symbol": normalize_symbol(raw_code, asset_type),
        "name": name,
        "price": price,
        "percentChange": percent,
        "change": (price - prev_close) if price > 0 and prev_close else None,
        "volume": max(0.0, _finite((snap or {}).get("volume")) or 0.0),
        "turnover": max(0.0, _finite((snap or {}).get("turnover")) or 0.0),
        "peTtm": _finite((snap or {}).get("pe_ttm_ratio")),
        "pb": _finite((snap or {}).get("pb_ratio")),
        "dividendYieldTtm": _finite((snap or {}).get("dividend_ratio_ttm")),
        "dividendTtm": dividend,
        "payoutRatio": (dividend / eps) * 100 if dividend is not None and eps > 0 else None,
        "open": _positive((snap or {}).get("open_price")),
        "prevClose": prev_close,
        "high": _positive((snap or {}).get("high_price")),
        "low": _positive((snap or {}).get("low_price")),
        "bid": _positive((snap or {}).get("bid_price")),
        "ask": _positive((snap or {}).get("ask_price")),
        "bidVol": _finite((snap or {}).get("bid_vol")),
        "askVol": _finite((snap or {}).get("ask_vol")),
        "amplitude": _finite((snap or {}).get("amplitude")),
        "turnoverRate": _finite((snap or {}).get("turnover_rate")),
        "volumeRatio": _finite((snap or {}).get("volume_ratio")),
        "marketCap": _positive((snap or {}).get("total_market_val")),
        "circulatingMarketCap": _positive((snap or {}).get("circular_market_val")),
        "changeSpeed": (
            ((price - five_min) / five_min) * 100
            if price > 0 and five_min and five_min > 0
            else None
        ),
    }


async def peek_cached_constituents_page(
    symbol: str,
    asset_type: str,
) -> dict[str, Any] | None:
    try:
        raw = await cache_get(constituents_cache_key(symbol, asset_type))
        if not raw:
            return None
        hit = json.loads(raw)
        if hit and hit.get("constituents"):
            return hit
    except Exception:  # noqa: BLE001
        pass
    return None


async def get_futu_constituents_page(
    symbol: str,
    asset_type: str,
    next_key: str | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    upper = symbol.upper().strip()
    empty = {
        "constituents": [],
        "nextKey": None,
        "hasMore": False,
        "total": 0,
        "source": "futu",
    }
    if not is_market_index_symbol(upper):
        return empty
    if not futu_configured(store):
        return {**empty, "degraded": True}

    cursor = (next_key or "").strip()
    plate = _cn_plate_code(upper) if asset_type == "cn" else None
    cache_key = constituents_cache_key(upper, asset_type)

    async def load() -> dict[str, Any]:
        page = (
            await _fetch_plate_page(plate, cursor, store)
            if plate
            else await _fetch_screen_page(upper, asset_type, cursor, store)
        )
        codes = [str(item.get("code") or "") for item in page["items"]]
        snaps = await _fetch_snapshots(codes, store)
        constituents = []
        for item in page["items"]:
            row = _map_row(item, snaps.get(str(item.get("code") or "")), asset_type)
            if row:
                constituents.append(row)
        priced = sum(1 for r in constituents if r["price"] > 0)
        degraded = bool(page["items"]) and priced < len(constituents)
        return {
            "constituents": constituents,
            "nextKey": page["nextKey"],
            "hasMore": bool(page["nextKey"]),
            "total": page["total"],
            "source": "futu",
            **({"degraded": True} if degraded or not constituents else {}),
        }

    try:
        if cursor:
            return await load()
        cached = await peek_cached_constituents_page(upper, asset_type)
        if cached:
            return cached
        fresh = await load()
        if fresh.get("constituents"):
            await cache_set(cache_key, json.dumps(fresh, ensure_ascii=False), FIRST_PAGE_TTL)
            return fresh
        stale = await peek_cached_constituents_page(upper, asset_type)
        if stale and stale.get("constituents"):
            return {**stale, "degraded": True}
        return fresh
    except Exception as exc:  # noqa: BLE001
        log.warning("[futu-constituents] failed: %s", exc)
        if cursor:
            raise
        stale = await peek_cached_constituents_page(upper, asset_type)
        if stale and stale.get("constituents"):
            return {**stale, "degraded": True}
        return {**empty, "degraded": True}
