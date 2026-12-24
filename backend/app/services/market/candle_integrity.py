"""Candle sanitize + venue session filter (parity with TS candle-integrity)."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

_NY = ZoneInfo("America/New_York")
_HK = ZoneInfo("Asia/Hong_Kong")
_CN = ZoneInfo("Asia/Shanghai")


def normalize_candle_timestamp(time: Any) -> int:
    try:
        t = float(time)
    except (TypeError, ValueError):
        return 0
    if not t or t <= 0:
        return 0
    return int(t // 1000) if t > 1e12 else int(t)


def _valid_candle(bar: dict[str, Any]) -> bool:
    try:
        o = float(bar["open"])
        h = float(bar["high"])
        low = float(bar["low"])
        c = float(bar["close"])
        vol = float(bar.get("volume") or 0)
    except (KeyError, TypeError, ValueError):
        return False
    if any(v <= 0 for v in (o, h, low, c)):
        return False
    if vol < 0:
        return False
    if h < low:
        return False
    if h < max(o, c) or low > min(o, c):
        return False
    return True


def sanitize_candle_series(bars: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_time: dict[int, dict[str, Any]] = {}
    for bar in bars:
        t = normalize_candle_timestamp(bar.get("time"))
        if not t or not _valid_candle(bar):
            continue
        by_time[t] = {
            **bar,
            "time": t,
            "open": float(bar["open"]),
            "high": float(bar["high"]),
            "low": float(bar["low"]),
            "close": float(bar["close"]),
            "volume": float(bar.get("volume") or 0),
        }
    return [by_time[k] for k in sorted(by_time)]


def _in_session(unix_sec: int, asset_type: str) -> bool:
    if asset_type == "stock":
        local = datetime.fromtimestamp(unix_sec, _NY)
        if local.weekday() >= 5:
            return False
        minutes = local.hour * 60 + local.minute
        return 9 * 60 + 30 <= minutes < 16 * 60
    if asset_type == "hk":
        local = datetime.fromtimestamp(unix_sec, _HK)
        if local.weekday() >= 5:
            return False
        minutes = local.hour * 60 + local.minute
        return (9 * 60 + 30 <= minutes < 12 * 60) or (
            13 * 60 <= minutes < 16 * 60
        )
    # cn
    local = datetime.fromtimestamp(unix_sec, _CN)
    if local.weekday() >= 5:
        return False
    minutes = local.hour * 60 + local.minute
    return (9 * 60 + 30 <= minutes < 11 * 60 + 30) or (
        13 * 60 <= minutes < 15 * 60
    )


def filter_intraday_bars_by_venue(
    bars: list[dict[str, Any]],
    asset_type: str,
    *,
    extended_hours: bool = False,
) -> list[dict[str, Any]]:
    clean = sanitize_candle_series(bars)
    if extended_hours or asset_type == "crypto":
        return clean
    return [b for b in clean if _in_session(int(b["time"]), asset_type)]


def default_intraday_from(resolution: str, to: int) -> int:
    """Weekend-spanning lookback (parity with TS intraday-window.ts)."""
    if resolution == "T":
        return to - 4 * 24 * 3600
    if resolution == "1":
        return to - 5 * 24 * 3600
    return to - 7 * 24 * 3600  # 5m
