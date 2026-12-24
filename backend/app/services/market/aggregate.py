"""OHLCV period aggregation (parity with TS lib/candles/aggregate.ts).

Daily bars are grouped into weekly / monthly / quarterly / yearly candles.
Weekly uses the ISO week (Monday-based); the resulting bar timestamp is the
first bar in each group (matching the TS implementation exactly).
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

AGGREGATABLE = {"W", "M", "Q", "Y"}


def _period_key(ts: int, kind: str) -> str:
    dt = datetime.fromtimestamp(ts, tz=timezone.utc)
    if kind == "W":
        monday = dt.date() - timedelta(days=dt.weekday())
        return monday.isoformat()
    if kind == "Y":
        return str(dt.year)
    if kind == "M":
        return f"{dt.year}-{dt.month}"
    return f"{dt.year}-Q{dt.month // 3 + 1}"


def aggregate_candles(bars: list[dict[str, Any]], kind: str) -> list[dict[str, Any]]:
    """Aggregate daily bars into W/M/Q/Y OHLCV. Non-aggregatable kinds pass through."""
    if not bars or kind not in AGGREGATABLE:
        return bars
    groups: dict[str, list[dict[str, Any]]] = {}
    for bar in sorted(bars, key=lambda b: b["time"]):
        key = _period_key(int(bar["time"]), kind)
        groups.setdefault(key, []).append(bar)
    out: list[dict[str, Any]] = []
    for group in groups.values():
        first, last = group[0], group[-1]
        out.append(
            {
                "time": first["time"],
                "open": first["open"],
                "high": max(g["high"] for g in group),
                "low": min(g["low"] for g in group),
                "close": last["close"],
                "volume": sum(g["volume"] for g in group),
            }
        )
    return out
