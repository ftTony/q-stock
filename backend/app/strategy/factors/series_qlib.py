"""stdlib reimplementation of selected Qlib Alpha158-style OHLCV windows.

See NOTICE. Formulas are factual math; not a vendored Qlib/pandas port.
"""

from __future__ import annotations

import math
from typing import Any


def _safe_div(num: float, den: float) -> float | None:
    if den == 0 or not math.isfinite(den) or not math.isfinite(num):
        return None
    return num / den


def _rolling_std(closes: list[float], period: int) -> list[float | None]:
    """Population std over trailing `period` closes (qlib ts_std style)."""
    n = len(closes)
    out: list[float | None] = [None] * n
    if period <= 1:
        return out
    for i in range(period - 1, n):
        window = closes[i - period + 1 : i + 1]
        mean = sum(window) / period
        var = sum((x - mean) ** 2 for x in window) / period
        out[i] = math.sqrt(var)
    return out


def _sma(values: list[float], period: int) -> list[float | None]:
    out: list[float | None] = [None] * len(values)
    if period <= 0:
        return out
    s = 0.0
    for i, v in enumerate(values):
        s += v
        if i >= period:
            s -= values[i - period]
        if i >= period - 1:
            out[i] = s / period
    return out


def qlib_roc(closes: list[float], lookback: int) -> list[float | None]:
    """close_{t-n} / close_t"""
    n = len(closes)
    out: list[float | None] = [None] * n
    for i in range(lookback, n):
        out[i] = _safe_div(closes[i - lookback], closes[i])
    return out


def qlib_kmid(bars: list[dict[str, Any]]) -> list[float | None]:
    """(close - open) / open"""
    return [
        _safe_div(float(b["c"]) - float(b["o"]), float(b["o"])) for b in bars
    ]


def qlib_klen(bars: list[dict[str, Any]]) -> list[float | None]:
    """(high - low) / open"""
    return [
        _safe_div(float(b["h"]) - float(b["l"]), float(b["o"])) for b in bars
    ]


def qlib_kup(bars: list[dict[str, Any]]) -> list[float | None]:
    """(high - max(open, close)) / open"""
    out: list[float | None] = []
    for b in bars:
        o, c, h = float(b["o"]), float(b["c"]), float(b["h"])
        out.append(_safe_div(h - max(o, c), o))
    return out


def qlib_klow(bars: list[dict[str, Any]]) -> list[float | None]:
    """(min(open, close) - low) / open"""
    out: list[float | None] = []
    for b in bars:
        o, c, lo = float(b["o"]), float(b["c"]), float(b["l"])
        out.append(_safe_div(min(o, c) - lo, o))
    return out


def qlib_ksft(bars: list[dict[str, Any]]) -> list[float | None]:
    """(2*close - high - low) / open"""
    out: list[float | None] = []
    for b in bars:
        o, c, h, lo = float(b["o"]), float(b["c"]), float(b["h"]), float(b["l"])
        out.append(_safe_div(2.0 * c - h - lo, o))
    return out


def qlib_std_over_close(closes: list[float], period: int) -> list[float | None]:
    stds = _rolling_std(closes, period)
    return [
        _safe_div(s, c) if s is not None else None
        for s, c in zip(stds, closes)
    ]


def rsv(bars: list[dict[str, Any]], period: int) -> list[float | None]:
    """(close - min_low) / (max_high - min_low) over period."""
    n = len(bars)
    out: list[float | None] = [None] * n
    if period <= 0:
        return out
    for i in range(period - 1, n):
        window = bars[i - period + 1 : i + 1]
        hi = max(float(b["h"]) for b in window)
        lo = min(float(b["l"]) for b in window)
        c = float(bars[i]["c"])
        out[i] = _safe_div(c - lo, hi - lo)
    return out


def bb_width(closes: list[float], period: int) -> list[float | None]:
    """(upper - lower) / mid with mid=SMA, band=2*std."""
    n = len(closes)
    out: list[float | None] = [None] * n
    ma = _sma(closes, period)
    stds = _rolling_std(closes, period)
    for i in range(n):
        m, s = ma[i], stds[i]
        if m is None or s is None or m == 0:
            continue
        out[i] = (4.0 * s) / m  # (m+2s - (m-2s)) / m
    return out


def vol_rel(bars: list[dict[str, Any]], period: int) -> list[float | None]:
    """volume / SMA(volume) - 1"""
    vols = [float(b.get("v") or 0) for b in bars]
    ma = _sma(vols, period)
    out: list[float | None] = []
    for v, m in zip(vols, ma):
        if m is None or m == 0:
            out.append(None)
        else:
            out.append(v / m - 1.0)
    return out


def qlib_corr_close_logvol(bars: list[dict[str, Any]], period: int) -> list[float | None]:
    """Pearson corr(close, log1p(volume)) over trailing window."""
    n = len(bars)
    out: list[float | None] = [None] * n
    if period < 2:
        return out
    closes = [float(b["c"]) for b in bars]
    logv = [math.log1p(max(0.0, float(b.get("v") or 0))) for b in bars]
    for i in range(period - 1, n):
        xs = closes[i - period + 1 : i + 1]
        ys = logv[i - period + 1 : i + 1]
        mx = sum(xs) / period
        my = sum(ys) / period
        num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
        dx = math.sqrt(sum((x - mx) ** 2 for x in xs))
        dy = math.sqrt(sum((y - my) ** 2 for y in ys))
        if dx == 0 or dy == 0:
            out[i] = None
        else:
            out[i] = num / (dx * dy)
    return out


def pct_from_high(bars: list[dict[str, Any]], period: int) -> list[float | None]:
    n = len(bars)
    out: list[float | None] = [None] * n
    for i in range(period - 1, n):
        hi = max(float(b["h"]) for b in bars[i - period + 1 : i + 1])
        out[i] = _safe_div(float(bars[i]["c"]), hi)
        if out[i] is not None:
            out[i] = out[i] - 1.0  # type: ignore[operator]
    return out


def pct_from_low(bars: list[dict[str, Any]], period: int) -> list[float | None]:
    n = len(bars)
    out: list[float | None] = [None] * n
    for i in range(period - 1, n):
        lo = min(float(b["l"]) for b in bars[i - period + 1 : i + 1])
        out[i] = _safe_div(float(bars[i]["c"]), lo)
        if out[i] is not None:
            out[i] = out[i] - 1.0  # type: ignore[operator]
    return out
