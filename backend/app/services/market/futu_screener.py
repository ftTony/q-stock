"""Thin Futu stock-screen + snapshot adapter for the screener drawer."""

from __future__ import annotations

import json
import logging
import math
import time
from typing import Any

from app.core.redis_client import cache_get, cache_set
from app.services.market.futu_http import futu_configured, futu_request, futu_request_page
from app.services.market.screener_model import (
    ScreenerMarket,
    SortDirection,
    filter_screener_rows,
    sort_screener_rows,
)
from app.services.market.symbols import normalize_symbol

log = logging.getLogger(__name__)

SCREEN_TTL_SEC = 60
BATCH_SIZE = 120
MAX_BATCHES = 6
MARKET_ID: dict[str, int] = {"stock": 2, "hk": 1, "cn": 3}

RETRIEVE_QUERIES: list[dict[str, Any]] = [
    {"simple_property": {"name": 2201}},
    {"simple_property": {"name": 2217}},
    {"simple_property": {"name": 2301}},
    {"simple_property": {"name": 2303}},
    {"simple_property": {"name": 2304}},
    {"simple_property": {"name": 2305}},
    {"cumulative_property": {"name": 3102, "days": 1}},
    {"cumulative_property": {"name": 3103, "days": 1}},
    {"cumulative_property": {"name": 3102, "days": 5}},
    {"cumulative_property": {"name": 3102, "days": 20}},
]


def _num(v: Any) -> float | None:
    if v is None or v == "":
        return None
    try:
        n = float(v)
    except (TypeError, ValueError):
        return None
    return n if math.isfinite(n) else None


def _positive(v: float | None) -> float | None:
    return v if v is not None and v > 0 else None


def _signed(v: float | None) -> float | None:
    return v if v is not None and math.isfinite(v) else None


def _bid_ask_ratio(bid: float | None, ask: float | None) -> float | None:
    if bid is None or ask is None or bid + ask <= 0:
        return None
    return ((bid - ask) / (bid + ask)) * 100


async def _fetch_snapshots(
    codes: list[str],
    asset_type: ScreenerMarket,
    *,
    store: dict[str, Any] | None,
) -> tuple[dict[str, dict[str, Any]], bool]:
    by_symbol: dict[str, dict[str, Any]] = {}
    rate_limited = False
    for i in range(0, len(codes), 100):
        chunk = codes[i : i + 100]
        if not chunk:
            break
        try:
            data = await futu_request(
                "POST",
                "/api/v1.0/quote/snapshot",
                body={"code_list": chunk},
                store=store,
            )
            for row in data.get("snapshot_list") or []:
                code = row.get("code")
                if not code:
                    continue
                by_symbol[normalize_symbol(str(code), asset_type)] = row
        except Exception as exc:  # noqa: BLE001
            msg = str(exc)
            if "rate limit" in msg.lower() or "439" in msg or "-11" in msg:
                rate_limited = True
            log.warning("[screener] snapshot chunk failed: %s", msg)
            if rate_limited:
                break
    return by_symbol, rate_limited


def _map_row(
    item: dict[str, Any],
    asset_type: ScreenerMarket,
    snapshot: dict[str, Any] | None,
) -> dict[str, Any] | None:
    code = item.get("code")
    if not code:
        return None
    symbol = normalize_symbol(str(code), asset_type)
    if not symbol:
        return None
    snap = snapshot or {}
    price = _positive(_num(snap.get("last_price")))
    if price is None:
        return None
    prev = _num(snap.get("prev_close_price")) or 0.0
    prev_ok = prev > 0 and 0.05 <= (price / prev) <= 20
    percent = ((price - prev) / prev) * 100 if prev_ok else 0.0
    previous_close = prev if prev_ok else (
        price / (1 + percent / 100) if percent > -99 else price
    )
    change = price - previous_close
    high = _num(snap.get("high_price"))
    low = _num(snap.get("low_price"))
    open_ = _num(snap.get("open_price"))
    volume = _num(snap.get("volume"))
    turnover = _num(snap.get("turnover"))
    snap_amp = (
        ((high - low) / previous_close) * 100
        if high and low and previous_close > 0
        else None
    )
    amplitude = _signed(_num(snap.get("amplitude"))) or snap_amp
    bid_price = _positive(_num(snap.get("bid_price")))
    ask_price = _positive(_num(snap.get("ask_price")))
    bid_size = _positive(_num(snap.get("bid_vol")))
    ask_size = _positive(_num(snap.get("ask_vol")))
    bid_ask = _signed(_num(snap.get("bid_ask_ratio"))) or _bid_ask_ratio(
        bid_size, ask_size
    )
    snap_cap = _positive(_num(snap.get("total_market_val")))
    market_cap = snap_cap / 1e8 if snap_cap is not None else None
    float_raw = _positive(_num(snap.get("circular_market_val")))
    float_cap = float_raw / 1e8 if float_raw is not None else None
    net_assets_raw = _positive(_num(snap.get("net_asset")))
    net_assets = net_assets_raw / 1e8 if net_assets_raw is not None else None
    net_profit_raw = _positive(_num(snap.get("net_profit")))
    net_profit = net_profit_raw / 1e8 if net_profit_raw is not None else None
    close20 = _positive(_num(snap.get("close_price_20day")))
    change20d = (price / close20 - 1) * 100 if close20 else None
    high52 = _positive(_num(snap.get("highest52weeks_price")))
    position52w = (price / high52) * 100 if high52 else None
    name = (
        snap.get("sc_name")
        or snap.get("name")
        or snap.get("tc_name")
        or item.get("sc_name")
        or item.get("name")
        or item.get("tc_name")
    )
    snap_updated = _num(snap.get("update_time"))
    row: dict[str, Any] = {
        "symbol": symbol,
        "price": price,
        "change": change,
        "percentChange": percent,
        "timestamp": int(snap_updated / 1000) if snap_updated else int(time.time()),
    }
    if name:
        row["name"] = name
    for key, val in (
        ("open", open_),
        ("high", high),
        ("low", low),
        ("previousClose", previous_close if previous_close > 0 else None),
        ("volume", volume if volume and volume > 0 else None),
        ("turnover", turnover if turnover and turnover > 0 else None),
        ("bidPrice", bid_price),
        ("askPrice", ask_price),
        ("bidSize", bid_size),
        ("askSize", ask_size),
        ("bidAskRatio", bid_ask),
        ("amplitude", amplitude if amplitude is not None and abs(amplitude) <= 1000 else None),
        ("turnoverRate", _signed(_num(snap.get("turnover_rate")))),
        ("volumeRatio", _signed(_num(snap.get("volume_ratio")))),
        ("marketCap", market_cap),
        ("floatMarketCap", float_cap),
        ("netAssets", net_assets),
        ("netProfit", net_profit),
        ("peStatic", _signed(_num(snap.get("pe_ratio")))),
        ("peTtm", _signed(_num(snap.get("pe_ttm_ratio")))),
        ("pb", _signed(_num(snap.get("pb_ratio")))),
        ("dividendYield", _signed(_num(snap.get("dividend_lfy_ratio")))),
        ("dividendYieldTtm", _signed(_num(snap.get("dividend_ratio_ttm")))),
        ("eps", _positive(_num(snap.get("earning_per_share")))),
        ("netAssetPerShare", _positive(_num(snap.get("net_asset_per_share")))),
        ("change20d", change20d),
        ("position52w", position52w),
    ):
        if val is not None:
            row[key] = val
    return row


async def get_futu_screener_page(
    *,
    market: ScreenerMarket,
    next_key: str = "",
    page_size: int = 25,
    filters: dict[str, Any],
    sort_field: str,
    sort_direction: SortDirection,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if not futu_configured(store):
        raise RuntimeError("Futu not configured")
    cache_key = ":".join(
        [
            "futu:screen:py:v1",
            market,
            next_key or "",
            json.dumps(filters, sort_keys=True, separators=(",", ":")),
            sort_field,
            sort_direction,
            str(page_size),
        ]
    )
    cached = await cache_get(cache_key)
    if cached:
        try:
            parsed = json.loads(cached)
            if isinstance(parsed, dict) and "rows" in parsed:
                return parsed
        except json.JSONDecodeError:
            pass

    body: dict[str, Any] = {
        "screen_queries": [
            {
                "simple_field_query": {
                    "simple_field": 1,
                    "screen_value_list": [MARKET_ID[market]],
                }
            }
        ],
        "retrieve_queries": RETRIEVE_QUERIES,
        "limit": BATCH_SIZE,
        "sort": {"direction": "DESC", "simple_property": {"name": 2301}},
    }
    if next_key:
        body["next_key"] = next_key

    seen: set[str] = set()
    rows: list[dict[str, Any]] = []
    cursor = next_key
    has_more = False
    total = 0

    for _ in range(MAX_BATCHES):
        page = await futu_request_page(
            "POST",
            "/api/v1.0/quote/stock-screen",
            body={**body, **({"next_key": cursor} if cursor else {})},
            store=store,
        )
        items = (page.get("data") or {}).get("items") or []
        codes = [str(it.get("code")) for it in items if it.get("code")]
        snapshots, rate_limited = await _fetch_snapshots(codes, market, store=store)
        for item in items:
            mapped = _map_row(
                item,
                market,
                snapshots.get(normalize_symbol(str(item.get("code") or ""), market)),
            )
            if not mapped or mapped["symbol"] in seen:
                continue
            seen.add(mapped["symbol"])
            rows.append(mapped)
        total = int(page.get("total") or len(rows))
        has_more = bool(page.get("hasMore") and page.get("nextKey"))
        cursor = str(page.get("nextKey") or "") if has_more else ""
        matched = len(filter_screener_rows(rows, filters))
        if rate_limited:
            has_more = False
            cursor = ""
        if not has_more or matched >= page_size:
            break

    filtered = sort_screener_rows(
        filter_screener_rows(rows, filters), sort_field, sort_direction
    )
    result = {
        "rows": filtered[:page_size],
        "nextKey": cursor if has_more else "",
        "hasMore": has_more,
        "total": total,
        "source": "futu",
    }
    await cache_set(cache_key, json.dumps(result), SCREEN_TTL_SEC)
    return result
