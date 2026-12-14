"""Local screener page built from rank boards (parity with TS screener-fallback)."""

from __future__ import annotations

import math
from typing import Any

from app.services.market.content import resolve_ranks
from app.services.market.screener_model import (
    ScreenerMarket,
    SortDirection,
    filter_screener_rows,
    sort_screener_rows,
)

BOARD_LIMIT = 50


def _numeric_page(next_key: str) -> int:
    try:
        n = float(next_key)
    except (TypeError, ValueError):
        return 0
    return math.floor(n) if math.isfinite(n) and n >= 0 else 0


def _quote_to_row(quote: dict[str, Any]) -> dict[str, Any] | None:
    symbol = quote.get("symbol")
    if not symbol:
        return None
    price = float(quote.get("price") or 0)
    change = float(quote.get("change") or 0)
    pct = float(quote.get("percentChange") or 0)
    high = float(quote.get("high") or 0)
    low = float(quote.get("low") or 0)
    prev = float(quote.get("previousClose") or 0)
    amplitude = (
        ((high - low) / prev) * 100
        if high > 0 and low >= 0 and prev > 0
        else None
    )
    bid_size_raw = quote.get("bidSize")
    ask_size_raw = quote.get("askSize")
    bid_size = (
        float(bid_size_raw)
        if isinstance(bid_size_raw, (int, float)) and bid_size_raw > 0
        else None
    )
    ask_size = (
        float(ask_size_raw)
        if isinstance(ask_size_raw, (int, float)) and ask_size_raw > 0
        else None
    )
    bid_ask = None
    if bid_size is not None and ask_size is not None and bid_size + ask_size > 0:
        bid_ask = ((bid_size - ask_size) / (bid_size + ask_size)) * 100

    row: dict[str, Any] = {
        "symbol": str(symbol),
        "price": price,
        "change": change,
        "percentChange": pct,
    }
    name = quote.get("nameZh") or quote.get("name")
    if name:
        row["name"] = name
    for key, src in (
        ("open", "open"),
        ("high", "high"),
        ("low", "low"),
        ("previousClose", "previousClose"),
        ("volume", "volume"),
        ("turnover", "turnover"),
    ):
        v = quote.get(src)
        if isinstance(v, (int, float)) and v > 0:
            row[key] = float(v)
    bid = quote.get("bid")
    ask = quote.get("ask")
    if isinstance(bid, (int, float)) and bid > 0:
        row["bidPrice"] = float(bid)
    if isinstance(ask, (int, float)) and ask > 0:
        row["askPrice"] = float(ask)
    if bid_size is not None:
        row["bidSize"] = bid_size
    if ask_size is not None:
        row["askSize"] = ask_size
    if bid_ask is not None:
        row["bidAskRatio"] = bid_ask
    if amplitude is not None and math.isfinite(amplitude):
        row["amplitude"] = amplitude
    ts = quote.get("timestamp")
    if isinstance(ts, (int, float)):
        row["timestamp"] = int(ts)
    return row


async def get_fallback_screener_page(
    *,
    market: ScreenerMarket,
    next_key: str = "0",
    page_size: int = 25,
    filters: dict[str, Any],
    sort_field: str,
    sort_direction: SortDirection,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    data = await resolve_ranks(market, BOARD_LIMIT, BOARD_LIMIT, store=store)
    boards = data.get("boards") or {}
    seen: set[str] = set()
    rows: list[dict[str, Any]] = []
    for quote in [
        *(boards.get("hot") or []),
        *(boards.get("gainers") or []),
        *(boards.get("losers") or []),
    ]:
        if not isinstance(quote, dict):
            continue
        sym = quote.get("symbol")
        if not sym or sym in seen:
            continue
        mapped = _quote_to_row(quote)
        if not mapped:
            continue
        seen.add(str(sym))
        rows.append(mapped)

    filtered = sort_screener_rows(
        filter_screener_rows(rows, filters), sort_field, sort_direction
    )
    page = _numeric_page(next_key)
    start = page * page_size
    end = start + page_size
    slice_rows = filtered[start:end]
    source = data.get("source")
    if source == "popular-fallback":
        out_source = "popular"
    elif source == "futu":
        out_source = "futu"
    else:
        out_source = "longbridge"
    return {
        "rows": slice_rows,
        "nextKey": str(page + 1) if end < len(filtered) else "",
        "hasMore": end < len(filtered),
        "total": len(filtered),
        "source": out_source,
    }
