"""TDD: new rule clause evaluation (rsi / momentum / drawdown)."""

from __future__ import annotations

from app.strategy.engine.replay_clauses import (
    drawdown_from_high_at,
    momentum_pct_at,
    rsi_series,
    rsi_threshold_at,
)
from app.strategy.factors.series import _rsi as factor_rsi


def test_momentum_insufficient_bars_is_false():
    closes = [100.0, 101.0, 102.0]
    assert momentum_pct_at(closes, 2, lookback=5, pct=1.0, op="gt") is False


def test_momentum_gt_triggers():
    # lookback=2: close[2]/close[0]-1 = 110/100-1 = 10%
    closes = [100.0, 105.0, 110.0]
    assert momentum_pct_at(closes, 2, lookback=2, pct=5.0, op="gt") is True
    assert momentum_pct_at(closes, 2, lookback=2, pct=15.0, op="gt") is False
    assert momentum_pct_at(closes, 2, lookback=2, pct=5.0, op="lt") is False


def test_drawdown_from_high():
    # window high at i=2 is 120; close 108 → 10% drawdown
    closes = [100.0, 120.0, 108.0]
    assert drawdown_from_high_at(closes, 2, lookback=2, pct=8.0) is True
    assert drawdown_from_high_at(closes, 2, lookback=2, pct=15.0) is False


def test_drawdown_insufficient_is_false():
    closes = [100.0, 101.0]
    assert drawdown_from_high_at(closes, 1, lookback=5, pct=5.0) is False


def test_rsi_insufficient_is_false():
    closes = [float(100 + i) for i in range(10)]
    series = rsi_series(closes, 14)
    assert rsi_threshold_at(series, 5, level=30, op="gt") is False


def test_rsi_cross_up():
    # Build a series that goes from oversold-ish toward higher RSI:
    # long decline then sharp bounce.
    down = [100.0 - i * 0.5 for i in range(20)]
    up = [down[-1] + i * 2.0 for i in range(1, 15)]
    closes = down + up
    series = rsi_series(closes, 14)
    # Find first cross_up of 30 if any
    hit = False
    for i in range(1, len(closes)):
        if rsi_threshold_at(series, i, level=30, op="cross_up"):
            hit = True
            break
    assert hit is True


def test_rsi_matches_factor_series():
    closes = [100.0 + ((i * 7) % 13) - 6 for i in range(80)]
    a = rsi_series(closes, 14)
    b = factor_rsi(closes, 14)
    assert a == b
