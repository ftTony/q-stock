"""Futu trading-days cache + warm (parity with TS futu-trading-days)."""

from __future__ import annotations

import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from app.core.redis_client import cache_get, cache_set
from app.services.market.futu_http import futu_configured, futu_request

log = logging.getLogger(__name__)

FutuTradeMarket = Literal["US", "HK", "SH"]
TradeDateType = Literal["WHOLE", "MORNING", "AFTERNOON"]

_YMD_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TRADE_TYPES = {"WHOLE", "MORNING", "AFTERNOON"}
_TTL_SEC = 6 * 60 * 60

EQUITY_TRADE_MARKETS: tuple[FutuTradeMarket, ...] = ("US", "HK", "SH")

# market -> { covered_from, covered_to, days: {ymd: info} }
_store: dict[str, dict[str, Any]] = {}


def clear_trading_calendar_store() -> None:
    _store.clear()


def parse_futu_trading_days_payload(data: dict[str, Any] | None) -> list[dict[str, Any]]:
    rows = (data or {}).get("trading_days") or []
    out: list[dict[str, Any]] = []
    for row in rows:
        time = str(row.get("time") or "").strip()
        if not _YMD_RE.match(time):
            continue
        raw_type = str(row.get("trade_date_type") or "").upper()
        if raw_type not in _TRADE_TYPES:
            continue
        try:
            trade_second = int(row.get("trade_second") or 0)
        except (TypeError, ValueError):
            continue
        if trade_second <= 0:
            continue
        out.append(
            {
                "time": time,
                "tradeDateType": raw_type,
                "tradeSecond": trade_second,
            }
        )
    return out


def inject_trading_calendar_window(
    market: FutuTradeMarket,
    from_ymd: str,
    to_ymd: str,
    days: list[dict[str, Any]],
) -> None:
    existing = _store.get(market)
    next_days: dict[str, dict[str, Any]] = dict(existing["days"]) if existing else {}
    for d in days:
        next_days[d["time"]] = d
    covered_from = (
        min(existing["coveredFrom"], from_ymd) if existing else from_ymd
    )
    covered_to = max(existing["coveredTo"], to_ymd) if existing else to_ymd
    _store[market] = {
        "days": next_days,
        "coveredFrom": covered_from,
        "coveredTo": covered_to,
    }


def is_trading_calendar_covered(
    market: FutuTradeMarket, from_ymd: str, to_ymd: str
) -> bool:
    cal = _store.get(market)
    if not cal:
        return False
    return cal["coveredFrom"] <= from_ymd and cal["coveredTo"] >= to_ymd


def lookup_trade_day(market: FutuTradeMarket, ymd: str) -> dict[str, Any]:
    cal = _store.get(market)
    if not cal or ymd < cal["coveredFrom"] or ymd > cal["coveredTo"]:
        return {"status": "unknown"}
    info = cal["days"].get(ymd)
    if not info:
        return {"status": "holiday"}
    return {"status": "trading", "info": info}


def default_trading_calendar_window(
    now: datetime | None = None,
) -> tuple[str, str]:
    now = now or datetime.now(timezone.utc)
    frm = now - timedelta(days=7)
    to = now + timedelta(days=120)
    return frm.strftime("%Y-%m-%d"), to.strftime("%Y-%m-%d")


async def ensure_trading_calendar_warm(
    markets: tuple[FutuTradeMarket, ...] | list[FutuTradeMarket],
    from_ymd: str,
    to_ymd: str,
    *,
    store: dict[str, Any] | None = None,
) -> None:
    if not _YMD_RE.match(from_ymd) or not _YMD_RE.match(to_ymd) or from_ymd > to_ymd:
        return
    if not futu_configured(store):
        return
    for market in markets:
        if is_trading_calendar_covered(market, from_ymd, to_ymd):
            continue
        try:
            cache_key = f"futu:trading-days:v1:{market}:{from_ymd}:{to_ymd}"
            cached = await cache_get(cache_key)
            if cached:
                import json

                days = parse_futu_trading_days_payload({"trading_days": json.loads(cached)})
            else:
                data = await futu_request(
                    "GET",
                    "/api/v1.0/quote/trading-days",
                    query={"market": market, "start": from_ymd, "end": to_ymd},
                    store=store,
                )
                days = parse_futu_trading_days_payload(data if isinstance(data, dict) else {})
                import json

                await cache_set(
                    cache_key,
                    json.dumps(
                        [
                            {
                                "time": d["time"],
                                "trade_date_type": d["tradeDateType"],
                                "trade_second": d["tradeSecond"],
                            }
                            for d in days
                        ]
                    ),
                    _TTL_SEC,
                )
            if not days:
                log.warning(
                    "[trading-calendar] warm %s %s..%s empty; skip cover",
                    market,
                    from_ymd,
                    to_ymd,
                )
                continue
            inject_trading_calendar_window(market, from_ymd, to_ymd, days)
        except Exception as exc:  # noqa: BLE001
            log.warning(
                "[trading-calendar] warm %s %s..%s failed: %s",
                market,
                from_ymd,
                to_ymd,
                exc,
            )
