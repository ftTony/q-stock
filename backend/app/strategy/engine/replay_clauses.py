"""Clause evaluators for educational rule replay (stdlib only)."""

from __future__ import annotations

from typing import Any

from app.strategy.factors.series import _rsi as rsi_series

__all__ = [
    "rsi_series",
    "rsi_threshold_at",
    "momentum_pct_at",
    "drawdown_from_high_at",
    "entry_clause_ok",
    "exit_clause_hit",
]


def rsi_threshold_at(
    series: list[float | None],
    i: int,
    *,
    level: float,
    op: str,
) -> bool:
    cur = series[i] if 0 <= i < len(series) else None
    if cur is None:
        return False
    if op == "gt":
        return cur > level
    if op == "lt":
        return cur < level
    prev = series[i - 1] if i >= 1 else None
    if prev is None:
        return False
    if op == "cross_up":
        return prev <= level < cur
    if op == "cross_down":
        return prev >= level > cur
    return False


def momentum_pct_at(
    closes: list[float],
    i: int,
    *,
    lookback: int,
    pct: float,
    op: str,
) -> bool:
    if lookback < 1 or i < lookback:
        return False
    base = closes[i - lookback]
    if not (base > 0):
        return False
    ret_pct = (closes[i] / base - 1.0) * 100.0
    if op == "gt":
        return ret_pct > pct
    if op == "lt":
        return ret_pct < pct
    return False


def drawdown_from_high_at(
    closes: list[float],
    i: int,
    *,
    lookback: int,
    pct: float,
) -> bool:
    if lookback < 1 or i < lookback:
        return False
    # Window: [i-lookback, i] inclusive of current for high reference,
    # compare current close vs prior+current high (educational).
    hi = max(closes[j] for j in range(i - lookback, i + 1))
    if not (hi > 0):
        return False
    dd = (hi - closes[i]) / hi * 100.0
    return dd >= pct


def entry_clause_ok(
    clause: dict[str, Any],
    closes: list[float],
    i: int,
    rsi_cache: dict[int, list[float | None]],
) -> bool | None:
    """Return True/False for known new types; None if caller should handle."""
    typ = clause.get("type")
    if typ == "rsi_threshold":
        period = int(clause["period"])
        if period not in rsi_cache:
            rsi_cache[period] = rsi_series(closes, period)
        return rsi_threshold_at(
            rsi_cache[period],
            i,
            level=float(clause["level"]),
            op=str(clause.get("op") or "gt"),
        )
    if typ == "momentum_pct":
        return momentum_pct_at(
            closes,
            i,
            lookback=int(clause["lookback"]),
            pct=float(clause["pct"]),
            op=str(clause.get("op") or "gt"),
        )
    if typ == "drawdown_from_high":
        return drawdown_from_high_at(
            closes,
            i,
            lookback=int(clause["lookback"]),
            pct=float(clause["pct"]),
        )
    return None


def exit_clause_hit(
    clause: dict[str, Any],
    closes: list[float],
    i: int,
    rsi_cache: dict[int, list[float | None]],
) -> bool | None:
    """Same evaluators as entry for the three new types."""
    return entry_clause_ok(clause, closes, i, rsi_cache)
