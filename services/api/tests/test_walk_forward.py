"""Walk-forward bounded folds."""

from __future__ import annotations

from datetime import datetime, timezone

from app.strategy.engine.walk_forward import walk_forward

T0 = int(datetime(2020, 1, 1, tzinfo=timezone.utc).timestamp() * 1000)
DAY = 86_400_000


def _bars(n: int = 200) -> list[dict]:
    return [
        {
            "t": T0 + i * DAY,
            "o": 100 + i * 0.1,
            "h": 100 + i * 0.1,
            "l": 100 + i * 0.1,
            "c": 100 + i * 0.1,
            "v": 1000,
        }
        for i in range(n)
    ]


RULES = {
    "entry": [{"type": "break_high", "lookback": 5}],
    "exit": [{"type": "hold_bars", "bars": 3}],
    "sizing": {"mode": "fixedQty", "qty": 1},
}
ASSUMP = {"fill": "signal_close", "slipBps": 0, "initialCash": 10_000}


def test_walk_forward_produces_folds():
    result = walk_forward(_bars(200), RULES, ASSUMP, folds=3)
    assert result["status"] == "ok"
    assert result["foldCount"] >= 1
    assert len(result["folds"]) == result["foldCount"]
    for fold in result["folds"]:
        assert "metrics" in fold
        assert fold["testBarCount"] >= 20


def test_walk_forward_insufficient():
    result = walk_forward(_bars(40), RULES, ASSUMP, folds=3)
    assert result["status"] == "insufficient"
    assert result["foldCount"] == 0


def test_walk_forward_fold_cap():
    result = walk_forward(_bars(400), RULES, ASSUMP, folds=20)
    assert result["foldCount"] <= 5
