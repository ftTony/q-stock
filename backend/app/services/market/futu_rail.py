"""Futu OpenAPI REST: order book / ticker / capital-distribution for rail panels."""

from __future__ import annotations

import logging
import time
from typing import Any
from urllib.parse import quote

from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.symbols import normalize_symbol, to_futu_symbol

log = logging.getLogger(__name__)


def _levels(rows: Any, *, precision: int = 0) -> list[dict[str, Any]]:
    scale = 10 ** max(0, int(precision or 0))
    out: list[dict[str, Any]] = []
    if not isinstance(rows, list):
        return out
    for row in rows:
        if not isinstance(row, dict):
            continue
        try:
            price = float(row.get("price") or 0)
        except (TypeError, ValueError):
            continue
        if not (price > 0):
            continue
        try:
            vol = float(row.get("volume") or 0) / scale
        except (TypeError, ValueError):
            vol = 0.0
        out.append(
            {
                "price": price,
                "volume": vol,
                "orderNum": int(row.get("order_count") or 0),
            }
        )
    return out


def _pick_book(books: list[Any]) -> dict[str, Any] | None:
    best: dict[str, Any] | None = None
    best_n = -1
    for book in books:
        if not isinstance(book, dict):
            continue
        prec = int(book.get("order_volume_precision") or 0)
        bids = _levels(book.get("bid_list"), precision=prec)
        asks = _levels(book.get("ask_list"), precision=prec)
        n = len(bids) + len(asks)
        if n > best_n:
            best_n = n
            best = {"bids": bids, "asks": asks}
    if best is None or best_n <= 0:
        return None
    return best


async def futu_depth(
    symbol: str,
    asset_type: str,
    *,
    levels: int = 10,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if asset_type == "crypto":
        raise RuntimeError("Futu rail depth skips crypto")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")
    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    data = await futu_request(
        "POST",
        "/api/v1.0/quote/order-book",
        body={"code": code, "num": max(1, min(60, levels))},
        store=store,
    )
    rows = data if isinstance(data, list) else [data]
    if not rows or not isinstance(rows[0], dict):
        raise RuntimeError(f"No Futu depth for {code}")
    book = _pick_book(list(rows[0].get("books") or []))
    if not book:
        raise RuntimeError(f"No Futu depth for {code}")
    return {
        "bids": book["bids"][:levels],
        "asks": book["asks"][:levels],
        "source": "futu",
    }


def _dir(raw: Any) -> str:
    s = str(raw or "").upper()
    if s in {"BUY", "UP", "B"}:
        return "up"
    if s in {"SELL", "DOWN", "S"}:
        return "down"
    return "neutral"


async def futu_trades(
    symbol: str,
    asset_type: str,
    *,
    count: int = 50,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if asset_type == "crypto":
        raise RuntimeError("Futu rail trades skips crypto")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")
    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    data = await futu_request(
        "GET",
        f"/api/v1.0/quote/{quote(code, safe='')}/rt-ticker",
        query={"num": max(1, min(750, count))},
        store=store,
    )
    if not isinstance(data, dict):
        raise RuntimeError(f"No Futu trades for {code}")
    rows = data.get("ticker_list") or []
    if not isinstance(rows, list) or not rows:
        raise RuntimeError(f"No Futu trades for {code}")
    out: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        try:
            price = float(row.get("price") or 0)
        except (TypeError, ValueError):
            continue
        if not (price > 0):
            continue
        try:
            t_raw = int(float(row.get("time") or 0))
        except (TypeError, ValueError):
            t_raw = 0
        # API returns ms; rail UI expects unix seconds (Longbridge parity).
        t_sec = t_raw // 1000 if t_raw > 1_000_000_000_000 else t_raw
        out.append(
            {
                "price": price,
                "volume": float(row.get("volume") or 0),
                "time": t_sec,
                "direction": _dir(row.get("ticker_direction")),
            }
        )
        if len(out) >= count:
            break
    if not out:
        raise RuntimeError(f"No Futu trades for {code}")
    return out


def _amt(*vals: Any) -> float:
    total = 0.0
    for v in vals:
        try:
            total += float(v or 0)
        except (TypeError, ValueError):
            pass
    return total


async def futu_capital(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if asset_type == "crypto":
        raise RuntimeError("Futu rail capital skips crypto")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")
    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    data = await futu_request(
        "GET",
        f"/api/v1.0/quote/{quote(code, safe='')}/capital-distribution",
        store=store,
    )
    if not isinstance(data, dict):
        raise RuntimeError(f"No Futu capital for {code}")
    # UI buckets: large = super+big; medium/small as-is.
    inflow = {
        "large": _amt(data.get("capital_in_super"), data.get("capital_in_big")),
        "medium": _amt(data.get("capital_in_mid")),
        "small": _amt(data.get("capital_in_small")),
    }
    outflow = {
        "large": _amt(data.get("capital_out_super"), data.get("capital_out_big")),
        "medium": _amt(data.get("capital_out_mid")),
        "small": _amt(data.get("capital_out_small")),
    }
    if sum(inflow.values()) + sum(outflow.values()) <= 0:
        raise RuntimeError(f"No Futu capital for {code}")
    try:
        upd = int(float(data.get("update_time") or 0))
    except (TypeError, ValueError):
        upd = 0
    ts = upd // 1000 if upd > 1_000_000_000_000 else (upd or int(time.time()))
    return {
        "timestamp": ts,
        "inflow": inflow,
        "outflow": outflow,
        "source": "futu",
    }
