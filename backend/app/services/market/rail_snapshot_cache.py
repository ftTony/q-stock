"""Last-good rail snapshots (depth / trades / capital) for off-hours UI."""

from __future__ import annotations

import json
import logging
import time
from typing import Any, Literal

from app.core.redis_client import cache_get, cache_set

log = logging.getLogger(__name__)

# Cover weekend + holiday long weekends; freshness is signaled via payload ts.
RAIL_SNAPSHOT_TTL_SEC = 72 * 3600
MAX_TRADES = 50

Kind = Literal["depth", "trades", "capital"]


def rail_snapshot_key(kind: Kind, asset_type: str, symbol: str) -> str:
    return f"mkt:rail:{kind}:v1:{asset_type}:{symbol.upper()}"


def _pack(payload: dict[str, Any], *, source: str | None = None) -> dict[str, Any]:
    body = dict(payload)
    body["ts"] = float(time.time())
    if source:
        body["source"] = source
    return body


async def write_depth_snapshot(
    asset_type: str,
    symbol: str,
    book: dict[str, Any],
    *,
    source: str = "live",
) -> None:
    bids = book.get("bids") or []
    asks = book.get("asks") or []
    if not bids and not asks:
        return
    key = rail_snapshot_key("depth", asset_type, symbol)
    body = _pack({"book": {"bids": bids, "asks": asks}}, source=source)
    await cache_set(key, json.dumps(body, ensure_ascii=False), RAIL_SNAPSHOT_TTL_SEC)


async def write_trades_snapshot(
    asset_type: str,
    symbol: str,
    trades: list[dict[str, Any]],
    *,
    source: str = "live",
) -> None:
    if not trades:
        return
    key = rail_snapshot_key("trades", asset_type, symbol)
    clipped = list(trades)[:MAX_TRADES]
    body = _pack({"trades": clipped}, source=source)
    await cache_set(key, json.dumps(body, ensure_ascii=False), RAIL_SNAPSHOT_TTL_SEC)


async def write_capital_snapshot(
    asset_type: str,
    symbol: str,
    capital: dict[str, Any],
    *,
    source: str = "longbridge",
) -> None:
    inflow = capital.get("inflow")
    outflow = capital.get("outflow")
    if not isinstance(inflow, dict) or not isinstance(outflow, dict):
        return
    key = rail_snapshot_key("capital", asset_type, symbol)
    body = _pack(
        {
            "timestamp": capital.get("timestamp"),
            "inflow": inflow,
            "outflow": outflow,
        },
        source=source,
    )
    await cache_set(key, json.dumps(body, ensure_ascii=False), RAIL_SNAPSHOT_TTL_SEC)


async def _read_raw(kind: Kind, asset_type: str, symbol: str) -> dict[str, Any] | None:
    key = rail_snapshot_key(kind, asset_type, symbol)
    raw = await cache_get(key)
    if not raw:
        return None
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None
    if not isinstance(data, dict):
        return None
    try:
        ts = float(data.get("ts") or 0)
    except (TypeError, ValueError):
        return None
    if ts <= 0:
        return None
    return data


def _as_of(ts: float) -> int:
    return int(ts)


async def read_depth_snapshot(
    asset_type: str,
    symbol: str,
) -> dict[str, Any] | None:
    data = await _read_raw("depth", asset_type, symbol)
    if not data:
        return None
    book = data.get("book")
    if not isinstance(book, dict):
        return None
    bids = book.get("bids") or []
    asks = book.get("asks") or []
    if not bids and not asks:
        return None
    return {
        "bids": bids,
        "asks": asks,
        "source": "cache-stale",
        "asOf": _as_of(float(data["ts"])),
        "degraded": True,
    }


async def read_trades_snapshot(
    asset_type: str,
    symbol: str,
    *,
    count: int = 50,
) -> dict[str, Any] | None:
    data = await _read_raw("trades", asset_type, symbol)
    if not data:
        return None
    trades = data.get("trades")
    if not isinstance(trades, list) or not trades:
        return None
    n = max(1, min(100, count))
    return {
        "trades": trades[:n],
        "source": "cache-stale",
        "asOf": _as_of(float(data["ts"])),
        "degraded": True,
    }


async def read_capital_snapshot(
    asset_type: str,
    symbol: str,
) -> dict[str, Any] | None:
    data = await _read_raw("capital", asset_type, symbol)
    if not data:
        return None
    inflow = data.get("inflow")
    outflow = data.get("outflow")
    if not isinstance(inflow, dict) or not isinstance(outflow, dict):
        return None
    return {
        "timestamp": data.get("timestamp"),
        "inflow": inflow,
        "outflow": outflow,
        "source": "cache-stale",
        "asOf": _as_of(float(data["ts"])),
        "degraded": True,
    }
