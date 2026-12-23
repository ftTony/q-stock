"""Factor series from OHLCV (stdlib only)."""

from __future__ import annotations

from typing import Any

from app.strategy.factors import series_qlib as qlib


def _closes(bars: list[dict[str, Any]]) -> list[float]:
    return [float(b["c"]) for b in bars]


def _sma(closes: list[float], period: int) -> list[float | None]:
    out: list[float | None] = [None] * len(closes)
    if period <= 0:
        return out
    s = 0.0
    for i, c in enumerate(closes):
        s += c
        if i >= period:
            s -= closes[i - period]
        if i >= period - 1:
            out[i] = s / period
    return out


def _rsi(closes: list[float], period: int = 14) -> list[float | None]:
    n = len(closes)
    out: list[float | None] = [None] * n
    if n < period + 1:
        return out
    gains = 0.0
    losses = 0.0
    for i in range(1, period + 1):
        d = closes[i] - closes[i - 1]
        if d >= 0:
            gains += d
        else:
            losses -= d
    avg_gain = gains / period
    avg_loss = losses / period
    if avg_loss == 0:
        out[period] = 100.0
    else:
        rs = avg_gain / avg_loss
        out[period] = 100 - (100 / (1 + rs))
    for i in range(period + 1, n):
        d = closes[i] - closes[i - 1]
        gain = d if d > 0 else 0.0
        loss = -d if d < 0 else 0.0
        avg_gain = (avg_gain * (period - 1) + gain) / period
        avg_loss = (avg_loss * (period - 1) + loss) / period
        if avg_loss == 0:
            out[i] = 100.0
        else:
            rs = avg_gain / avg_loss
            out[i] = 100 - (100 / (1 + rs))
    return out


def _atr_pct(bars: list[dict[str, Any]], period: int = 14) -> list[float | None]:
    n = len(bars)
    out: list[float | None] = [None] * n
    trs: list[float] = []
    for i in range(n):
        h = float(bars[i]["h"])
        l = float(bars[i]["l"])
        c = float(bars[i]["c"])
        if i == 0:
            trs.append(h - l)
        else:
            prev_c = float(bars[i - 1]["c"])
            trs.append(max(h - l, abs(h - prev_c), abs(l - prev_c)))
    if n < period:
        return out
    atr = sum(trs[:period]) / period
    c0 = float(bars[period - 1]["c"])
    out[period - 1] = (atr / c0 * 100) if c0 else None
    for i in range(period, n):
        atr = (atr * (period - 1) + trs[i]) / period
        c = float(bars[i]["c"])
        out[i] = (atr / c * 100) if c else None
    return out


def factor_series(
    factor_id: str, bars: list[dict[str, Any]], params: dict[str, Any]
) -> list[float | None]:
    closes = _closes(bars)
    n = len(closes)
    if factor_id.startswith("mom_"):
        lookback = int(params.get("lookback") or 5)
        out: list[float | None] = [None] * n
        for i in range(lookback, n):
            prev = closes[i - lookback]
            out[i] = (closes[i] / prev - 1) if prev else None
        return out
    if factor_id.startswith("ma_dev_"):
        period = int(params.get("period") or 20)
        ma = _sma(closes, period)
        return [(c / m - 1) if m else None for c, m in zip(closes, ma)]
    if factor_id.startswith("rsi_"):
        return _rsi(closes, int(params.get("period") or 14))
    if factor_id.startswith("atr_pct_"):
        return _atr_pct(bars, int(params.get("period") or 14))

    if factor_id.startswith("qlib_roc"):
        return qlib.qlib_roc(closes, int(params.get("lookback") or 5))
    if factor_id == "qlib_kmid":
        return qlib.qlib_kmid(bars)
    if factor_id == "qlib_klen":
        return qlib.qlib_klen(bars)
    if factor_id == "qlib_kup":
        return qlib.qlib_kup(bars)
    if factor_id == "qlib_klow":
        return qlib.qlib_klow(bars)
    if factor_id == "qlib_ksft":
        return qlib.qlib_ksft(bars)
    if factor_id.startswith("qlib_std"):
        return qlib.qlib_std_over_close(closes, int(params.get("period") or 20))
    if factor_id.startswith("rsv_"):
        return qlib.rsv(bars, int(params.get("period") or 14))
    if factor_id.startswith("bb_width_"):
        return qlib.bb_width(closes, int(params.get("period") or 20))
    if factor_id.startswith("vol_rel_"):
        return qlib.vol_rel(bars, int(params.get("period") or 20))
    if factor_id == "qlib_corr20" or factor_id.startswith("qlib_corr"):
        return qlib.qlib_corr_close_logvol(bars, int(params.get("period") or 20))
    if factor_id.startswith("pct_from_high_"):
        return qlib.pct_from_high(bars, int(params.get("period") or 20))
    if factor_id.startswith("pct_from_low_"):
        return qlib.pct_from_low(bars, int(params.get("period") or 20))

    return [None] * n
