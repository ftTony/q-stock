"""Futu history-kline date bounds (market-local; minute end exclusive)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

# Minute/second ktypes where Futu treats YYYY-MM-DD `end` as exclusive 00:00.
_INTRADAY_KTYPES = {1, 6, 7, 8, 9, 10, 14, 15, 26, 29, 101, 105, 110, 115, 130, 145}


def market_tz(asset_type: str) -> ZoneInfo:
    if asset_type == "cn":
        return ZoneInfo("Asia/Shanghai")
    if asset_type == "hk":
        return ZoneInfo("Asia/Hong_Kong")
    return ZoneInfo("America/New_York")


def market_ymd(unix_sec: int, asset_type: str) -> str:
    return datetime.fromtimestamp(unix_sec, tz=market_tz(asset_type)).strftime(
        "%Y-%m-%d"
    )


def history_kline_date_bounds(
    frm: int,
    to: int,
    *,
    asset_type: str,
    ktype: int,
) -> tuple[str, str]:
    """
    Return (start, end) query dates for Futu history-kline.

    For minute/second bars, Futu docs: a date-only `end` cuts off at that day's
    00:00 (excluding the day). Same-day start==end returns empty. Use end+1 day.
    """
    tz = market_tz(asset_type)
    start_d = datetime.fromtimestamp(frm, tz=tz).date()
    end_d = datetime.fromtimestamp(to, tz=tz).date()
    if ktype in _INTRADAY_KTYPES:
        end_d = end_d + timedelta(days=1)
    if end_d <= start_d:
        end_d = start_d + timedelta(days=1)
    return start_d.isoformat(), end_d.isoformat()


def parse_kline_row(row: dict[str, Any], *, frm: int, to: int) -> dict[str, Any] | None:
    """Map one Futu kline row; drop empty placeholders past the live tip."""
    try:
        t_raw = row.get("time_key")
        t = int(float(t_raw))
    except (TypeError, ValueError):
        return None
    if t > 1_000_000_000_000:
        t = t // 1000
    if t < frm or t > to:
        return None

    def px(*keys: str) -> float:
        for k in keys:
            try:
                v = float(row.get(k) or 0)
            except (TypeError, ValueError):
                continue
            if v > 0:
                return v
        return 0.0

    o = px("open", "open_price")
    h = px("high", "high_price")
    lo = px("low", "low_price")
    c = px("close", "close_price")
    if not (c > 0 and o > 0):
        return None
    try:
        vol = float(row.get("volume") or 0)
    except (TypeError, ValueError):
        vol = 0.0
    return {
        "time": t,
        "open": o,
        "high": h if h > 0 else max(o, c),
        "low": lo if lo > 0 else min(o, c),
        "close": c,
        "volume": vol,
    }


def utc_ymd(unix_sec: int) -> str:
    """Legacy UTC day stamp (daily+ bars / non-intraday callers)."""
    return datetime.fromtimestamp(unix_sec, tz=timezone.utc).strftime("%Y-%m-%d")


def next_ymd(ymd: str) -> str:
    y, m, d = (int(x) for x in ymd.split("-"))
    return (date(y, m, d) + timedelta(days=1)).isoformat()
