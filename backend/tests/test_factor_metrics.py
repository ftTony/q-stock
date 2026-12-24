"""Factor series + ranking unit tests."""

from __future__ import annotations

from datetime import datetime, timezone

from app.strategy.factors.metrics import compute_factor_ranking, rank_factors
from app.strategy.factors.series import factor_series

T0 = int(datetime(2020, 1, 1, tzinfo=timezone.utc).timestamp() * 1000)
DAY = 86_400_000


def _bars(n: int = 120) -> list[dict]:
    return [
        {
            "t": T0 + i * DAY,
            "o": 100 + i * 0.2,
            "h": 101 + i * 0.2,
            "l": 99 + i * 0.2,
            "c": 100 + i * 0.2,
            "v": 1000,
        }
        for i in range(n)
    ]


def test_mom_series_length():
    bars = _bars(50)
    series = factor_series("mom_5", bars, {"lookback": 5})
    assert len(series) == 50
    assert series[4] is None
    assert series[5] is not None


def test_rank_factors_ok():
    bars_by = {"AAA": _bars(120), "BBB": _bars(120)}
    result = rank_factors(
        ["mom_5", "mom_20", "rsi_14"],
        bars_by,
        corr_threshold=0.99,
        finalist_limit=2,
    )
    assert len(result["ranking"]) == 3
    assert result["finalistLimit"] == 2
    assert len(result["finalists"]) <= 2


def test_compute_unknown_factor():
    row = compute_factor_ranking("nope", {"AAA": _bars()})
    assert row["status"] == "unknown"
