"""Unit tests for strategy lab tunable params + quota date helpers."""

from __future__ import annotations

import pytest

from app.core.errors import AppError
from app.services.replay_quota import parse_range_dates
from app.strategy.tunable_params import list_tunable_params, parse_param_values


def test_list_tunable_params_ma_cross() -> None:
    rules = {
        "entry": [{"type": "ma_cross", "fast": 10, "slow": 60}],
        "exit": [{"type": "stop_pct", "pct": 5}],
    }
    params = list_tunable_params(rules)
    ids = {p["id"] for p in params}
    assert "entry.0.fast" in ids
    assert "entry.0.slow" in ids
    assert "exit.0.pct" in ids


def test_parse_param_values() -> None:
    assert parse_param_values([5, 10, 10, 20]) == [5.0, 10.0, 20.0]
    with pytest.raises(ValueError):
        parse_param_values([1])


def test_parse_range_dates_ok() -> None:
    a, b = parse_range_dates("2024-01-01", "2024-06-01")
    assert a < b


def test_parse_range_dates_invalid() -> None:
    with pytest.raises(AppError) as ei:
        parse_range_dates("2024-06-01", "2024-01-01")
    assert ei.value.status_code == 400
