"""Corporate actions on the price timeline — splits / reverse splits / ex-dividend.

Parity with TS lib/market/corporate-events.ts + providers/futu-corporate.ts.
Decorative data: any provider failure degrades to fewer markers, never an error.

Sources (in priority order):
- Futu `corporate-actions/rehab` — full history with locale-aware payout wording.
- Finnhub `/stock/split` (US stocks).
- Derivation from unadjusted vs forward-adjusted daily candles (paged).
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

import httpx

from app.core.redis_client import cache_get, cache_set
from app.core.settings import get_settings
from app.services.market.facade import get_candles
from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.symbols import normalize_symbol, to_futu_symbol

log = logging.getLogger(__name__)

RATIO_JUMP_EPSILON = 0.005
DERIVE_WINDOW_DAYS = 5 * 365
CANDLE_PAGE_DAYS = 300
DAY = 86400
CACHE_TTL_HIT = 6 * 3600
CACHE_TTL_EMPTY = 5 * 60


def _utc_day_start_sec(ms: int) -> int:
    dt = datetime.fromtimestamp(ms / 1000, tz=timezone.utc)
    return int(datetime(dt.year, dt.month, dt.day, tzinfo=timezone.utc).timestamp())


def _parse_rehab_date(value: str | None) -> int | None:
    if not value:
        return None
    m = re.search(r"(\d{4})[-/](\d{2})[-/](\d{2})", value)
    if not m:
        return None
    return int(
        datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), tzinfo=timezone.utc).timestamp()
    )


def _describe(row: dict[str, Any], locale: str) -> str | None:
    loc = (locale or "en").lower()
    if loc.startswith("zh-tw") or loc.startswith("zh-hk"):
        keys = ("desc_tc", "desc_sc", "desc_en")
    elif loc.startswith("zh"):
        keys = ("desc_sc", "desc_tc", "desc_en")
    else:
        keys = ("desc_en", "desc_sc", "desc_tc")
    for key in keys:
        val = row.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return None


def _num(value: Any) -> float | None:
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return n if n == n and n > 0 else None


async def _futu_events(
    symbol: str,
    asset_type: str,
    frm: int,
    to: int,
    locale: str,
    store: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    if asset_type == "crypto" or not futu_configured(store):
        return []
    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    try:
        res = await futu_request(
            "GET",
            f"/api/v1.0/quote/{quote(code, safe='')}/corporate-actions/rehab",
            query={"divi_mode": "include_divi"},
            store=store,
        )
        rows: list[dict[str, Any]] = []
        if isinstance(res, dict):
            inner = res.get("data") if isinstance(res.get("data"), dict) else res
            rows = inner.get("rehabs") or []
        out: list[dict[str, Any]] = []
        for row in rows:
            time = _parse_rehab_date(row.get("ex_div_date"))
            if time is None or time < frm or time > to:
                continue
            types = row.get("action_types") or []
            is_split = "SPLIT" in types
            is_join = "JOIN" in types
            is_div = "DIVIDEND" in types or "SPECIALDIVIDEND" in types
            if not (is_split or is_join or is_div):
                continue
            if is_split or is_join:
                base = _num(row.get("split_base"))
                ert = _num(row.get("split_ert"))
                ratio = ert / base if base and ert else 1.0
                kind = "split" if is_split else "reverseSplit"
                factor = ratio if is_split else 1 / (ratio or 1)
            else:
                kind = "exDividend"
                factor = 1.0
            out.append(
                {
                    "time": time,
                    "kind": kind,
                    "factor": factor,
                    "detail": _describe(row, locale),
                }
            )
        return sorted(out, key=lambda e: e["time"])
    except Exception as exc:  # noqa: BLE001
        log.warning("[corp-events] futu failed: %s", exc)
        return []


async def _finnhub_splits(symbol: str, frm: int, to: int) -> list[dict[str, Any]]:
    key = get_settings().finnhub_api_key.strip()
    if not key:
        return []
    fmt = lambda sec: datetime.fromtimestamp(sec, tz=timezone.utc).strftime("%Y-%m-%d")
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=10.0) as client:
            res = await client.get(
                "https://finnhub.io/api/v1/stock/split",
                params={
                    "symbol": symbol,
                    "from": fmt(frm),
                    "to": fmt(to),
                    "token": key,
                },
            )
            if not res.is_success:
                return []
            data = res.json()
        out: list[dict[str, Any]] = []
        for s in data.get("splits") or []:
            date = s.get("date")
            if not date:
                continue
            try:
                t = int(datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp())
                from_n = float(s.get("fromNum") or 0)
                to_n = float(s.get("toNum") or 0)
            except (ValueError, TypeError):
                continue
            if not (from_n > 0 and to_n > 0):
                continue
            factor = from_n / to_n
            out.append(
                {
                    "time": t,
                    "kind": "split" if factor >= 1 else "reverseSplit",
                    "factor": factor,
                }
            )
        return sorted(out, key=lambda e: e["time"])
    except Exception as exc:  # noqa: BLE001
        log.warning("[corp-events] finnhub failed: %s", exc)
        return []


async def _paged_daily_candles(
    symbol: str,
    asset_type: str,
    frm: int,
    to: int,
    adjust: str,
    store: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """Page daily candles backward — brokers often cap ~400 bars per call."""
    by_time: dict[int, dict[str, Any]] = {}
    cursor_to = to
    for _ in range(24):
        if cursor_to <= frm:
            break
        cursor_from = max(frm, cursor_to - CANDLE_PAGE_DAYS * DAY)
        try:
            payload = await get_candles(
                symbol,
                asset_type,
                resolution="D",
                frm=cursor_from,
                to=cursor_to,
                adjust=adjust,
                store=store,
            )
        except Exception as exc:  # noqa: BLE001
            log.warning("[corp-events] candle page failed: %s", exc)
            break
        bars = payload.get("bars") or []
        if not bars:
            break
        earliest = float("inf")
        for b in bars:
            t = int(b["time"])
            by_time[t] = b
            if t < earliest:
                earliest = t
        if not (earliest < cursor_to):
            break
        cursor_to = int(earliest) - DAY
        if earliest <= frm:
            break
    return [by_time[t] for t in sorted(by_time)]


async def _derive_events(
    symbol: str,
    asset_type: str,
    frm: int,
    to: int,
    store: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    window_from = max(1, min(frm, to - DERIVE_WINDOW_DAYS * DAY))
    try:
        raw_bars, adj_bars = await asyncio.gather(
            _paged_daily_candles(symbol, asset_type, window_from, to, "none", store),
            _paged_daily_candles(symbol, asset_type, window_from, to, "forward", store),
        )
    except Exception as exc:  # noqa: BLE001
        log.warning("[corp-events] derive failed: %s", exc)
        return []
    if not raw_bars or not adj_bars:
        return []
    adj_by_time = {int(b["time"]): float(b["close"]) for b in adj_bars}
    ratio_at: list[tuple[int, float]] = []
    for b in raw_bars:
        t = int(b["time"])
        close = float(b["close"])
        c = adj_by_time.get(t)
        if c is None or not (c > 0) or not (close > 0):
            continue
        ratio_at.append((t, close / c))
    events: list[dict[str, Any]] = []
    for i in range(1, len(ratio_at)):
        _prev_t, prev_r = ratio_at[i - 1]
        cur_t, cur_r = ratio_at[i]
        if not (prev_r > 0 and cur_r > 0):
            continue
        factor = prev_r / cur_r
        if abs(factor - 1) < RATIO_JUMP_EPSILON or not (factor > 0):
            continue
        kind = (
            "split"
            if factor > 1.5
            else "reverseSplit"
            if factor < 1 / 1.5
            else "exDividend"
        )
        events.append(
            {"time": _utc_day_start_sec(cur_t * 1000), "kind": kind, "factor": factor}
        )
    return events


async def get_corporate_events(
    symbol: str,
    asset_type: str,
    frm: int,
    to: int,
    locale: str = "en",
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Return corporate actions for chart markers (decorative; never raises)."""
    if asset_type == "crypto":
        return []
    loc = (locale or "en").lower()[:5]
    key = f"corp-events:v4:{asset_type}:{symbol}:{loc}"
    try:
        cached = await cache_get(key)
        if cached:
            return json.loads(cached)
    except Exception:  # noqa: BLE001
        pass

    events = await _futu_events(symbol, asset_type, frm, to, loc, store)
    if not events and asset_type == "stock":
        events = await _finnhub_splits(symbol, frm, to)
    if not events:
        events = await _derive_events(symbol, asset_type, frm, to, store)

    try:
        ttl = CACHE_TTL_HIT if events else CACHE_TTL_EMPTY
        await cache_set(key, json.dumps(events, ensure_ascii=False), ttl)
    except Exception:  # noqa: BLE001
        pass
    return events
