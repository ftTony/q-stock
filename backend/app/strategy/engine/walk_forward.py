"""Bounded walk-forward out-of-sample folds for educational replay."""

from __future__ import annotations

from typing import Any

from app.strategy.engine.replay import run_replay

# Hard caps for 1GB host
MAX_FOLDS = 5
MIN_TRAIN_BARS = 60
MIN_TEST_BARS = 20


def walk_forward(
    bars: list[dict[str, Any]],
    rules: Any,
    assumptions: dict[str, Any],
    *,
    folds: int = 3,
    train_bars: int | None = None,
    test_bars: int | None = None,
) -> dict[str, Any]:
    """
    Expanding or rolling train/test windows along daily bars.
    Default: split remaining history into `folds` equal test windows
    after a minimum train prefix.
    """
    n = len(bars)
    folds = max(1, min(MAX_FOLDS, int(folds)))
    if n < MIN_TRAIN_BARS + MIN_TEST_BARS:
        return {
            "status": "insufficient",
            "folds": [],
            "foldCount": 0,
            "message": "Not enough bars for walk-forward",
        }

    test_len = test_bars or max(MIN_TEST_BARS, (n - MIN_TRAIN_BARS) // folds)
    train_len = train_bars or max(MIN_TRAIN_BARS, n - folds * test_len)
    if train_len + test_len > n:
        train_len = max(MIN_TRAIN_BARS, n - test_len)

    fold_results: list[dict[str, Any]] = []
    cursor = train_len
    for fi in range(folds):
        test_start = cursor
        test_end = min(n, test_start + test_len)
        if test_end - test_start < MIN_TEST_BARS:
            break
        train_slice = bars[:test_start]
        test_slice = bars[test_start:test_end]
        # Run OOS on test window only (rules fixed; no in-fold retune).
        oos = run_replay(test_slice, rules, assumptions)
        fold_results.append(
            {
                "fold": fi + 1,
                "trainBarCount": len(train_slice),
                "testBarCount": len(test_slice),
                "trainFrom": train_slice[0]["t"] if train_slice else None,
                "trainTo": train_slice[-1]["t"] if train_slice else None,
                "testFrom": test_slice[0]["t"],
                "testTo": test_slice[-1]["t"],
                "metrics": {
                    "totalReturnPct": oos["totalReturnPct"],
                    "maxDrawdownPct": oos["maxDrawdownPct"],
                    "tradeCount": oos["tradeCount"],
                    "winRate": oos["winRate"],
                    "buyHoldReturnPct": oos["buyHoldReturnPct"],
                    "sharpeRatio": oos["sharpeRatio"],
                    "calmarRatio": oos["calmarRatio"],
                },
            }
        )
        cursor = test_end
        if cursor >= n:
            break

    if not fold_results:
        return {
            "status": "insufficient",
            "folds": [],
            "foldCount": 0,
            "message": "Could not form walk-forward folds",
        }

    return {
        "status": "ok",
        "foldCount": len(fold_results),
        "folds": fold_results,
        "inSample": None,  # caller may attach full-range metrics separately
    }
