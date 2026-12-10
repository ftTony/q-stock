"""Futu short daily-volume → ShortRow (parity with TS futu-short.ts)."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

from app.core.redis_client import cache_get, cache_set
from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.symbols import normalize_symbol, to_futu_symbol

log = logging.getLogger(__name__)

_CACHE_TTL_SEC = 600


def _finite(v: Any) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if f == f else None


def map_futu_short_item(row: dict[str, Any]) -> dict[str, Any] | None:
    """Map one Futu daily-short item → chart ShortRow (rate + close primary)."""
    ts_raw = str(row.get("timestamp_str") or "").strip()
    ts_ms = _finite(row.get("timestamp")) or 0.0
    if ts_raw:
        timestamp = ts_raw
    elif ts_ms > 0:
        ms = ts_ms if ts_ms > 1e12 else ts_ms * 1000
        timestamp = datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime(
            "%Y-%m-%d"
        )
    else:
        return None

    close = _finite(row.get("close_price"))

    short_pct = _finite(row.get("short_percent"))
    avg_ratio = _finite(row.get("daily_trade_avg_ratio"))
    short_shares = _finite(row.get("short_sell_shares_traded"))
    traded = _finite(row.get("shares_traded"))
    rate: float | None = None
    if short_pct is not None:
        rate = short_pct
    elif short_shares is not None and traded is not None and traded > 0:
        rate = (short_shares / traded) * 100
    elif avg_ratio is not None:
        rate = avg_ratio

    us_shares = _finite(row.get("total_shares_short"))
    vol = _finite(row.get("volume"))
    turnover = _finite(row.get("short_sell_turnover"))

    amount = us_shares if us_shares is not None else short_shares
    if vol is not None:
        total_amount = vol
    elif turnover is not None:
        total_amount = turnover
    else:
        total_amount = traded

    return {
        "timestamp": timestamp,
        "rate": rate,
        "close": close,
        "amount": amount,
        "totalAmount": total_amount,
        "balance": None,
    }


async def fetch_futu_short(
    symbol: str,
    asset_type: str,
    count: int = 30,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """GET /api/v1.0/quote/{symbol}/short/daily-volume — HK/US short history."""
    if asset_type in {"crypto", "cn"}:
        raise RuntimeError("Futu short is HK/US only")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")

    normalized = normalize_symbol(symbol, asset_type)
    code = to_futu_symbol(normalized, asset_type)
    n = min(90, max(1, int(count)))
    cache_key = f"futu:short:{code}:{n}"

    try:
        cached = await cache_get(cache_key)
        if cached:
            return json.loads(cached)
    except Exception:  # noqa: BLE001
        pass

    path = f"/api/v1.0/quote/{quote(code, safe='')}/short/daily-volume"
    data = await futu_request("GET", path, query={"count": n}, store=store)
    items = (data or {}).get("items") or []
    out = [r for r in (map_futu_short_item(i) for i in items) if r is not None]
    if not out:
        raise RuntimeError(f"No short data for {code}")

    try:
        await cache_set(cache_key, json.dumps(out), _CACHE_TTL_SEC)
    except Exception:  # noqa: BLE001
        log.debug("futu short cache set failed", exc_info=True)
    return out
