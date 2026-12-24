"""Futu official rank boards (parity with TS futu-rank.ts).

@see https://open.futunn.com/zh-cn/api/quote/rank/rank-top-movers
@see https://open.futunn.com/zh-cn/api/quote/rank/rank-hot-list
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import Any, Literal

from app.core.redis_client import cache_get, cache_set
from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.symbols import normalize_symbol

log = logging.getLogger(__name__)

RankBoard = Literal["hot", "gainers", "losers"]

_RANK_CACHE_TTL_SEC = 60


def futu_rank_markets(asset_type: str) -> list[str]:
    if asset_type == "stock":
        return ["US"]
    if asset_type == "hk":
        return ["HK"]
    if asset_type == "cn":
        return ["SH", "SZ"]
    raise ValueError("Futu ranks support US / HK / CN equities only")


def futu_hot_list_market(asset_type: str) -> str:
    if asset_type == "stock":
        return "US"
    if asset_type == "hk":
        return "HK"
    if asset_type == "cn":
        return "CN"
    raise ValueError("Futu hot list supports US / HK / CN equities only")


def _as_num(v: Any) -> float:
    if v is None or v == "":
        return 0.0
    try:
        n = float(v)
    except (TypeError, ValueError):
        return 0.0
    return n if n == n else 0.0


def map_futu_top_mover(
    row: dict[str, Any], asset_type: str
) -> dict[str, Any] | None:
    code = row.get("code")
    if not code:
        return None
    price = _as_num(row.get("cur_price"))
    if not (price > 0):
        return None
    percent_change = _as_num(row.get("change_ratio"))
    change = _as_num(row.get("change_amount"))
    out: dict[str, Any] = {
        "symbol": normalize_symbol(str(code), asset_type),
        "assetType": asset_type,
        "price": price,
        "change": change,
        "percentChange": percent_change,
        "high": price,
        "low": price,
        "open": price,
        "previousClose": (
            price / (1 + percent_change / 100) if percent_change != 0 else price
        ),
        "timestamp": int(time.time()),
        "source": "futu",
    }
    vol = _as_num(row.get("volume"))
    if vol > 0:
        out["volume"] = vol
    turnover = _as_num(row.get("turnover"))
    if turnover > 0:
        out["turnover"] = turnover
    name = row.get("name")
    if name:
        out["name"] = name
    return out


def _map_snapshot(row: dict[str, Any], asset_type: str) -> dict[str, Any] | None:
    price = float(row.get("last_price") or 0)
    previous_close = float(row.get("prev_close_price") or 0)
    code = row.get("code")
    if (
        not code
        or not row.get("equity_valid")
        or row.get("suspension")
        or not (price > 0)
    ):
        return None
    change = price - previous_close
    out: dict[str, Any] = {
        "symbol": normalize_symbol(str(code), asset_type),
        "assetType": asset_type,
        "price": price,
        "change": change,
        "percentChange": (change / previous_close) * 100 if previous_close > 0 else 0,
        "high": float(row.get("high_price") or 0),
        "low": float(row.get("low_price") or 0),
        "open": float(row.get("open_price") or 0),
        "previousClose": previous_close,
        "timestamp": (
            int(row["update_time"] / 1000)
            if row.get("update_time")
            else int(time.time())
        ),
        "source": "futu",
    }
    vol = float(row.get("volume") or 0)
    if vol > 0:
        out["volume"] = vol
    turnover = float(row.get("turnover") or 0)
    if turnover > 0:
        out["turnover"] = turnover
    name = row.get("sc_name") or row.get("name") or row.get("tc_name")
    if name:
        out["name"] = name
    return out


async def _fetch_top_movers(
    asset_type: str,
    sort_dir: Literal["DESCENDING", "ASCENDING"],
    limit: int,
    *,
    store: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    page_size = min(200, max(1, limit))
    out: list[dict[str, Any]] = []
    seen: set[str] = set()

    for market in futu_rank_markets(asset_type):
        data = await futu_request(
            "GET",
            "/api/v1.0/quote/rank/top-movers",
            query={
                "market": market,
                "sort_dir": sort_dir,
                "page_size": page_size,
            },
            store=store,
        )
        items = (data or {}).get("items") or []
        for row in items:
            q = map_futu_top_mover(row, asset_type)
            if not q or q["symbol"] in seen:
                continue
            seen.add(q["symbol"])
            out.append(q)

    reverse = sort_dir == "DESCENDING"
    out.sort(key=lambda q: float(q.get("percentChange") or 0), reverse=reverse)
    return out[:limit]


async def _fetch_hot_board(
    asset_type: str,
    limit: int,
    *,
    store: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    n = min(50, max(1, int(limit)))
    # Snapshot drops suspended / invalid rows — over-fetch so we still fill `n`.
    page_size = min(200, max(n * 3, n + 12))
    market = futu_hot_list_market(asset_type)
    data = await futu_request(
        "GET",
        "/api/v1.0/quote/rank/hot-list",
        query={
            "market": market,
            "sort_field": "TRADE_HEAT",
            "sort_dir": "DESCENDING",
            "page_size": page_size,
        },
        store=store,
    )
    items = (data or {}).get("items") or []
    codes: list[str] = []
    names: dict[str, str] = {}
    for row in items:
        code = row.get("code")
        if not code:
            continue
        codes.append(str(code))
        if row.get("name"):
            names[normalize_symbol(str(code), asset_type)] = str(row["name"])
    if not codes:
        raise RuntimeError(f"Futu hot-list empty for {market}")

    snap = await futu_request(
        "POST",
        "/api/v1.0/quote/snapshot",
        body={"code_list": codes[:page_size]},
        store=store,
    )
    by_sym: dict[str, dict[str, Any]] = {}
    for row in (snap or {}).get("snapshot_list") or []:
        q = _map_snapshot(row, asset_type)
        if not q:
            continue
        nm = names.get(q["symbol"])
        if nm and not q.get("name"):
            q["name"] = nm
        by_sym[q["symbol"]] = q

    ordered: list[dict[str, Any]] = []
    for code in codes:
        sym = normalize_symbol(code, asset_type)
        q = by_sym.get(sym)
        if q:
            ordered.append(q)
        if len(ordered) >= n:
            break
    if not ordered:
        raise RuntimeError(f"Futu hot-list snapshot empty for {market}")
    return ordered


async def get_futu_rank_list(
    asset_type: str,
    board: RankBoard,
    limit: int,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not futu_configured(store):
        raise RuntimeError("Futu not configured")
    if asset_type not in {"stock", "hk", "cn"}:
        raise ValueError("Futu ranks support US / HK / CN equities only")
    n = min(50, max(1, int(limit)))
    key = f"futu:rank:api:v3:{asset_type}:{board}:{n}"
    cached = await cache_get(key)
    if cached:
        try:
            parsed = json.loads(cached)
            if isinstance(parsed, list):
                return parsed
        except json.JSONDecodeError:
            pass

    if board == "hot":
        rows = await _fetch_hot_board(asset_type, n, store=store)
    else:
        rows = await _fetch_top_movers(
            asset_type,
            "DESCENDING" if board == "gainers" else "ASCENDING",
            n,
            store=store,
        )
    await cache_set(key, json.dumps(rows), _RANK_CACHE_TTL_SEC)
    return rows


async def get_futu_rank_boards(
    asset_type: str,
    limit: int,
    hot_limit: int | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, list[dict[str, Any]]]:
    if not futu_configured(store):
        raise RuntimeError("Futu not configured")
    movers = min(50, max(1, int(limit)))
    hot_n = min(50, max(1, int(hot_limit if hot_limit is not None else limit)))
    hot, gainers, losers = await asyncio.gather(
        get_futu_rank_list(asset_type, "hot", hot_n, store=store),
        get_futu_rank_list(asset_type, "gainers", movers, store=store),
        get_futu_rank_list(asset_type, "losers", movers, store=store),
    )
    return {"hot": hot, "gainers": gainers, "losers": losers}
