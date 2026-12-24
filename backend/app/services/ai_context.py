"""Compact market context for AI features (candles + snapshot)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.services.market.facade import get_candles, get_quote
from app.services.market import content as content_svc
from app.strategy.factors.series import _rsi, _sma


def _round(n: float, digits: int = 4) -> float:
    p = 10**digits
    return round(n * p) / p


def _pct(from_v: float, to_v: float) -> float | None:
    if not (from_v > 0):
        return None
    return _round(((to_v - from_v) / from_v) * 100, 2)


def _label_structure(bars: list[dict[str, Any]]) -> str:
    if len(bars) < 20:
        return "insufficient"
    slice_ = bars[-20:]
    highs = [float(b["high"]) for b in slice_]
    lows = [float(b["low"]) for b in slice_]
    first_hi, second_hi = max(highs[:10]), max(highs[10:])
    first_lo, second_lo = min(lows[:10]), min(lows[10:])
    last = slice_[-1]
    last_c = float(last["close"])
    if last_c < first_lo * 0.98:
        return "breakdown"
    if last_c > first_hi * 1.02:
        return "breakout"
    if second_hi > first_hi and second_lo >= first_lo * 0.995:
        return "higher_highs"
    if second_lo < first_lo and second_hi <= first_hi * 1.005:
        return "lower_lows"
    return "range"


async def fetch_candle_features(
    *,
    symbol: str,
    asset_type: str,
    from_ms: float | None = None,
    to_ms: float | None = None,
) -> dict[str, Any]:
    now = int(datetime.now(timezone.utc).timestamp())
    frm = int((from_ms or 0) / 1000) if from_ms else now - 86400 * 160
    to = int((to_ms or 0) / 1000) if to_ms else now
    if frm >= to:
        frm = to - 86400 * 160
    raw = await get_candles(symbol, asset_type, resolution="D", frm=frm, to=to)
    bars = list(raw.get("bars") or raw.get("candles") or [])
    # Normalize keys
    norm: list[dict[str, Any]] = []
    for b in bars:
        if not isinstance(b, dict):
            continue
        t = b.get("t") or b.get("time") or b.get("timestamp")
        o, h, l, c = b.get("o", b.get("open")), b.get("h", b.get("high")), b.get(
            "l", b.get("low")
        ), b.get("c", b.get("close"))
        v = b.get("v", b.get("volume", 0))
        if None in (o, h, l, c):
            continue
        ms = int(t) if isinstance(t, (int, float)) else 0
        if ms < 1_000_000_000_000:
            ms *= 1000
        norm.append(
            {
                "t": ms,
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(c),
                "volume": float(v or 0),
            }
        )
    if from_ms is not None and to_ms is not None:
        lo, hi = min(from_ms, to_ms), max(from_ms, to_ms)
        norm = [b for b in norm if lo <= b["t"] <= hi]

    empty = {
        "barCount": 0,
        "from": "",
        "to": "",
        "lastClose": None,
        "change5dPct": None,
        "change20dPct": None,
        "recentHigh": None,
        "recentLow": None,
        "distToMa25Pct": None,
        "distToMa99Pct": None,
        "rsi14": None,
        "macdHist": None,
        "macdHistRising": None,
        "volatility20dPct": None,
        "structure": "insufficient",
        "recentPctChanges": [],
        "recentBars": [],
    }
    if not norm:
        return empty

    closes = [b["close"] for b in norm]
    ma25 = _sma(closes, 25)
    ma99 = _sma(closes, 99)
    rsi = _rsi(closes, 14)
    last = norm[-1]
    last_c = last["close"]
    last_ma25 = ma25[-1] if ma25 else None
    last_ma99 = ma99[-1] if ma99 else None
    last_rsi = rsi[-1] if rsi else None

    def iso(ms: int) -> str:
        return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).date().isoformat()

    recent = norm[-12:]
    pct_changes: list[float] = []
    for i in range(max(0, len(closes) - 20), len(closes) - 1):
        p = _pct(closes[i], closes[i + 1])
        if p is not None:
            pct_changes.append(p)

    vol20 = None
    if len(closes) >= 21:
        rets = []
        for i in range(len(closes) - 20, len(closes)):
            p = _pct(closes[i - 1], closes[i])
            if p is not None:
                rets.append(p)
        if rets:
            mean = sum(rets) / len(rets)
            var = sum((x - mean) ** 2 for x in rets) / len(rets)
            vol20 = _round(var**0.5, 2)

    return {
        "barCount": len(norm),
        "from": iso(norm[0]["t"]),
        "to": iso(norm[-1]["t"]),
        "lastClose": _round(last_c),
        "change5dPct": _pct(closes[-6], last_c) if len(closes) >= 6 else None,
        "change20dPct": _pct(closes[-21], last_c) if len(closes) >= 21 else None,
        "recentHigh": _round(max(b["high"] for b in norm[-20:])) if len(norm) >= 5 else None,
        "recentLow": _round(min(b["low"] for b in norm[-20:])) if len(norm) >= 5 else None,
        "distToMa25Pct": _pct(last_ma25, last_c) if last_ma25 else None,
        "distToMa99Pct": _pct(last_ma99, last_c) if last_ma99 else None,
        "rsi14": _round(last_rsi, 2) if last_rsi is not None else None,
        "macdHist": None,
        "macdHistRising": None,
        "volatility20dPct": vol20,
        "structure": _label_structure(norm),
        "recentPctChanges": pct_changes[-20:],
        "recentBars": [
            {
                "d": iso(b["t"]),
                "o": _round(b["open"]),
                "h": _round(b["high"]),
                "l": _round(b["low"]),
                "c": _round(b["close"]),
                "v": _round(b["volume"], 2),
            }
            for b in recent
        ],
    }


async def build_symbol_snapshot(
    *,
    symbol: str,
    asset_type: str,
    include_candles: bool = True,
    news_limit: int = 6,
) -> dict[str, Any]:
    degraded = False
    quote = None
    try:
        quote = await get_quote(symbol, asset_type)
    except Exception:  # noqa: BLE001
        degraded = True

    news_items: list[dict[str, Any]] = []
    try:
        news_res = await content_svc.resolve_news(
            symbol=symbol, asset_type=asset_type, limit=news_limit
        )
        items = news_res.get("news") or news_res.get("items") or []
        if isinstance(items, list):
            news_items = items[:news_limit]
    except Exception:  # noqa: BLE001
        degraded = True

    candles = None
    if include_candles:
        try:
            candles = await fetch_candle_features(symbol=symbol, asset_type=asset_type)
            if candles.get("barCount", 0) < 20:
                degraded = True
        except Exception:  # noqa: BLE001
            degraded = True

    return {
        "symbol": symbol.upper(),
        "assetType": asset_type,
        "quote": quote,
        "news": news_items,
        "candles": candles,
        "sources": {
            "news": len(news_items),
            "candleBars": (candles or {}).get("barCount") or 0,
            "hasQuote": bool(quote),
        },
        "degraded": degraded,
    }
