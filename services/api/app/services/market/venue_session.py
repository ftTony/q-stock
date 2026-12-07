"""Venue open/closed status + Futu calendar overlay (TS session.ts parity)."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from app.services.market.session import get_us_market_phase
from app.services.market.trading_calendar import lookup_trade_day

_HK = ZoneInfo("Asia/Hong_Kong")
_CN = ZoneInfo("Asia/Shanghai")
_NY = ZoneInfo("America/New_York")

_FULL_TRADE_SECONDS = {"US": 23400, "HK": 19800, "SH": 14400}


def _clock(tz: ZoneInfo, now: datetime | None = None) -> tuple[int, int]:
    dt = datetime.now(tz) if now is None else (
        now.astimezone(tz) if now.tzinfo else now.replace(tzinfo=tz)
    )
    return dt.weekday(), dt.hour * 60 + dt.minute


def _ymd(tz: ZoneInfo, now: datetime | None = None) -> str:
    dt = datetime.now(tz) if now is None else (
        now.astimezone(tz) if now.tzinfo else now.replace(tzinfo=tz)
    )
    return dt.strftime("%Y-%m-%d")


def asset_type_to_market(asset_type: str) -> str | None:
    if asset_type == "stock":
        return "US"
    if asset_type == "hk":
        return "HK"
    if asset_type == "cn":
        return "SH"
    return None


def clock_venue_session_status(
    asset_type: str, now: datetime | None = None
) -> dict[str, Any]:
    if asset_type == "crypto":
        return {"kind": "open", "phase": "regular"}
    if asset_type == "hk":
        weekday, minutes = _clock(_HK, now)
        if weekday >= 5:
            return {"kind": "closed", "reason": "weekend"}
        if 12 * 60 <= minutes < 13 * 60:
            return {"kind": "closed", "reason": "lunch"}
        if 9 * 60 + 30 <= minutes < 16 * 60:
            return {"kind": "open", "phase": "regular"}
        return {"kind": "closed", "reason": "outside_hours"}
    if asset_type == "cn":
        weekday, minutes = _clock(_CN, now)
        if weekday >= 5:
            return {"kind": "closed", "reason": "weekend"}
        if 11 * 60 + 30 <= minutes < 13 * 60:
            return {"kind": "closed", "reason": "lunch"}
        if (9 * 60 + 30 <= minutes < 11 * 60 + 30) or (
            13 * 60 <= minutes < 15 * 60
        ):
            return {"kind": "open", "phase": "regular"}
        return {"kind": "closed", "reason": "outside_hours"}

    phase = get_us_market_phase(now)
    if phase in {"regular", "pre", "post", "overnight"}:
        return {"kind": "open", "phase": phase}
    return {"kind": "closed", "reason": "weekend"}


def _refine_with_trade_day(
    asset_type: str,
    market: str,
    now: datetime | None,
    info: dict[str, Any],
    clock_status: dict[str, Any],
) -> dict[str, Any]:
    tz = _NY if asset_type == "stock" else _HK if asset_type == "hk" else _CN
    _weekday, minutes = _clock(tz, now)
    trade_type = info.get("tradeDateType") or "WHOLE"
    trade_second = int(info.get("tradeSecond") or 0)

    if trade_type == "MORNING":
        if asset_type == "hk":
            if 9 * 60 + 30 <= minutes < 12 * 60:
                return {"kind": "open", "phase": "regular"}
            if minutes >= 12 * 60:
                return {"kind": "early_close", "closeMinutes": 12 * 60}
        if asset_type == "cn":
            if 9 * 60 + 30 <= minutes < 11 * 60 + 30:
                return {"kind": "open", "phase": "regular"}
            if minutes >= 11 * 60 + 30:
                return {"kind": "early_close", "closeMinutes": 11 * 60 + 30}
        if asset_type == "stock":
            close_min = 9 * 60 + 30 + trade_second // 60
            if 9 * 60 + 30 <= minutes < close_min:
                return {"kind": "open", "phase": "regular"}
            if close_min <= minutes < 20 * 60:
                return {"kind": "early_close", "closeMinutes": close_min}

    if trade_type == "AFTERNOON":
        if asset_type == "hk":
            if 13 * 60 <= minutes < 16 * 60:
                return {"kind": "open", "phase": "regular"}
            if minutes < 13 * 60:
                return {"kind": "closed", "reason": "outside_hours"}
        if asset_type == "cn":
            if 13 * 60 <= minutes < 15 * 60:
                return {"kind": "open", "phase": "regular"}
            if minutes < 13 * 60:
                return {"kind": "closed", "reason": "outside_hours"}

    full = _FULL_TRADE_SECONDS.get(market, 23400)
    if trade_type == "WHOLE" and 0 < trade_second < full * 0.85 and asset_type == "stock":
        close_min = 9 * 60 + 30 + trade_second // 60
        if 9 * 60 + 30 <= minutes < close_min:
            return {"kind": "open", "phase": "regular"}
        if close_min <= minutes < 16 * 60:
            return {"kind": "early_close", "closeMinutes": close_min}

    return clock_status


def get_venue_session_status(
    asset_type: str, now: datetime | None = None
) -> dict[str, Any]:
    clock = clock_venue_session_status(asset_type, now)
    market = asset_type_to_market(asset_type)
    if not market:
        return clock
    tz = _NY if asset_type == "stock" else _HK if asset_type == "hk" else _CN
    hit = lookup_trade_day(market, _ymd(tz, now))  # type: ignore[arg-type]
    if hit["status"] == "unknown":
        return clock
    if hit["status"] == "holiday":
        if clock.get("kind") == "closed" and clock.get("reason") == "weekend":
            return clock
        return {"kind": "closed", "reason": "holiday"}
    return _refine_with_trade_day(asset_type, market, now, hit["info"], clock)


def is_asset_session_open(asset_type: str, now: datetime | None = None) -> bool:
    if asset_type == "crypto":
        return True
    status = get_venue_session_status(asset_type, now)
    return status.get("kind") == "open" and status.get("phase") == "regular"


def get_equity_session(now: datetime | None = None) -> dict[str, Any]:
    us_open = is_asset_session_open("stock", now)
    hk_open = is_asset_session_open("hk", now)
    cn_open = is_asset_session_open("cn", now)
    return {
        "usOpen": us_open,
        "hkOpen": hk_open,
        "cnOpen": cn_open,
        "anyOpen": us_open or hk_open or cn_open,
    }
