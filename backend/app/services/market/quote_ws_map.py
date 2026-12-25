"""Map Futu Quote WS frames → browser quote-ws protocol payloads."""

from __future__ import annotations

import time
from typing import Any

from app.services.market.futu_constituents import INDEX_FUTU
from app.services.market.symbols import (
    CN_INDICES,
    HK_INDICES,
    US_INDICES,
    normalize_symbol,
    to_futu_symbol,
)

# Reverse INDEX_FUTU: US..SPX → (stock, SPX, id)
_FUTU_INDEX_META: dict[str, tuple[str, str, str]] = {}
for _row in (*US_INDICES, *HK_INDICES, *CN_INDICES):
    fid = str(_row["id"])
    code = INDEX_FUTU.get(fid) or INDEX_FUTU.get(str(_row["symbol"]))
    if code:
        _FUTU_INDEX_META[code] = (str(_row["assetType"]), str(_row["symbol"]), fid)


def to_futu_push_code(symbol: str, asset_type: str) -> str | None:
    if asset_type == "crypto":
        return None
    s = symbol.upper().strip()
    if s in INDEX_FUTU:
        return INDEX_FUTU[s]
    if s in INDEX_FUTU.values():
        return s
    try:
        return to_futu_symbol(s, asset_type)
    except ValueError:
        return None


def from_futu_push_code(code: str) -> tuple[str, str] | None:
    """Return (asset_type, normalized_symbol) for a Futu push symbol."""
    c = (code or "").strip()
    if not c:
        return None
    if c in _FUTU_INDEX_META:
        asset, sym, _ = _FUTU_INDEX_META[c]
        return asset, sym
    if c.startswith("US.."):
        # Index without meta — treat as stock bare
        return "stock", c.removeprefix("US..")
    if c.startswith("US."):
        return "stock", normalize_symbol(c, "stock")
    if c.startswith("HK."):
        return "hk", normalize_symbol(c, "hk")
    if c.startswith(("SH.", "SZ.", "BJ.")):
        return "cn", normalize_symbol(c, "cn")
    return None


def index_defs_by_futu_code() -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    for row in (*US_INDICES, *HK_INDICES, *CN_INDICES):
        code = to_futu_push_code(str(row["symbol"]), str(row["assetType"]))
        if code:
            out[code] = row
    return out


def _session_block(raw: dict[str, Any] | None, prev_close: float) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    price = float(raw.get("price") or 0)
    if not (price > 0):
        return None
    change = price - prev_close if prev_close > 0 else 0.0
    pct = (change / prev_close * 100) if prev_close > 0 else 0.0
    out: dict[str, Any] = {
        "price": price,
        "change": change,
        "percentChange": pct,
        "changePercent": pct,
    }
    high = float(raw.get("high_price") or 0)
    low = float(raw.get("low_price") or 0)
    vol = float(raw.get("volume") or 0)
    if high > 0:
        out["high"] = high
    if low > 0:
        out["low"] = low
    if vol > 0:
        out["volume"] = vol
    return out


def map_quote_frame(symbol_code: str, data: dict[str, Any]) -> dict[str, Any] | None:
    parsed = from_futu_push_code(symbol_code)
    if not parsed:
        return None
    asset_type, symbol = parsed
    price = float(data.get("last_price") or 0)
    if not (price > 0):
        return None
    prev = float(data.get("prev_close_price") or 0)
    change = price - prev
    pct = (change / prev * 100) if prev else 0.0
    ts_ms = data.get("data_time_ms")
    try:
        ts = int(float(ts_ms) // 1000) if ts_ms else int(time.time())
    except (TypeError, ValueError):
        ts = int(time.time())
    quote: dict[str, Any] = {
        "symbol": symbol,
        "assetType": asset_type,
        "price": price,
        "change": change,
        "percentChange": pct,
        "changePercent": pct,
        "high": float(data.get("high_price") or price),
        "low": float(data.get("low_price") or price),
        "open": float(data.get("open_price") or price),
        "previousClose": prev,
        "timestamp": ts,
        "asOf": ts,
        "source": "futu",
    }
    vol = float(data.get("volume") or 0)
    if vol > 0:
        quote["volume"] = vol
    try:
        turnover = float(data.get("turnover") or 0)
    except (TypeError, ValueError):
        turnover = 0.0
    if turnover > 0:
        quote["turnover"] = turnover
    try:
        bid = float(data.get("bid_price") or 0)
    except (TypeError, ValueError):
        bid = 0.0
    if bid > 0:
        quote["bid"] = bid
    try:
        ask = float(data.get("ask_price") or 0)
    except (TypeError, ValueError):
        ask = 0.0
    if ask > 0:
        quote["ask"] = ask
    if asset_type == "stock":
        pre = _session_block(data.get("pre_market"), prev)
        post = _session_block(data.get("after_market"), prev)
        overnight = _session_block(data.get("overnight"), prev)
        if pre:
            quote["preMarket"] = pre
        if post:
            quote["postMarket"] = post
        if overnight:
            quote["overnight"] = overnight
    return quote


def map_order_book_frame(
    symbol_code: str, data: dict[str, Any]
) -> dict[str, Any] | None:
    parsed = from_futu_push_code(symbol_code)
    if not parsed:
        return None
    asset_type, symbol = parsed

    def levels(rows: Any) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        if not isinstance(rows, list):
            return out
        for row in rows:
            if not isinstance(row, dict):
                continue
            price = float(row.get("price") or 0)
            vol = float(row.get("volume") or 0)
            if not (price > 0):
                continue
            out.append(
                {
                    "price": price,
                    "volume": vol,
                    "orderNum": int(row.get("order_count") or 0),
                }
            )
        return out

    return {
        "assetType": asset_type,
        "symbol": symbol,
        "book": {
            "bids": levels(data.get("bid_list")),
            "asks": levels(data.get("ask_list")),
        },
    }


def map_ticker_frame(
    symbol_code: str, data: dict[str, Any]
) -> dict[str, Any] | None:
    parsed = from_futu_push_code(symbol_code)
    if not parsed:
        return None
    asset_type, symbol = parsed
    rows = data.get("ticker_list") or []
    if not isinstance(rows, list) or not rows:
        return None
    trades: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        price = float(row.get("price") or 0)
        if not (price > 0):
            continue
        direction_raw = str(row.get("direction") or "").upper()
        if direction_raw == "BUY":
            direction = "up"
        elif direction_raw == "SELL":
            direction = "down"
        else:
            direction = "neutral"
        try:
            t_ms = int(float(row.get("time_ms") or 0))
        except (TypeError, ValueError):
            t_ms = int(time.time() * 1000)
        trades.append(
            {
                "price": price,
                "volume": float(row.get("volume") or 0),
                "time": t_ms if t_ms > 1e12 else t_ms * 1000,
                "direction": direction,
            }
        )
    if not trades:
        return None
    return {
        "assetType": asset_type,
        "symbol": symbol,
        "trades": trades,
        "mode": "append",
    }


def map_index_quote(
    defn: dict[str, str], quote: dict[str, Any]
) -> dict[str, Any]:
    return {
        "id": defn.get("id") or quote.get("symbol"),
        "symbol": defn.get("symbol") or quote.get("symbol"),
        "nameKey": defn.get("nameKey") or "",
        "assetType": defn.get("assetType") or quote.get("assetType"),
        "price": quote.get("price"),
        "change": quote.get("change"),
        "percentChange": quote.get("percentChange"),
        "open": quote.get("open"),
        "high": quote.get("high"),
        "low": quote.get("low"),
        "previousClose": quote.get("previousClose"),
    }
