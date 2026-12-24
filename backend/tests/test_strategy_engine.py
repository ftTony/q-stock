"""Parity tests for Python strategy replay engine (vs TS replay-engine)."""

from __future__ import annotations

from datetime import datetime, timezone, timedelta

from app.strategy.engine.replay import run_replay


DAY_MS = 86_400_000
T0 = int(datetime(2020, 1, 1, tzinfo=timezone.utc).timestamp() * 1000)

BASE = {"fill": "signal_close", "slipBps": 0, "initialCash": 10_000}


def bars_from_closes(closes: list[float]) -> list[dict]:
    return [
        {
            "t": T0 + i * DAY_MS,
            "o": c,
            "h": c,
            "l": c,
            "c": c,
            "v": 1000,
        }
        for i, c in enumerate(closes)
    ]


def test_deterministic_ma_cross():
    closes = [
        100, 101, 102, 103, 104, 105, 106, 107, 108, 110, 109, 108, 107, 106,
        105, 104, 103, 102, 101, 100, 99, 98, 97, 96, 95, 94, 93, 92, 91, 90,
    ]
    bars = bars_from_closes(closes)
    rules = {
        "entry": [{"type": "ma_cross", "fast": 3, "slow": 5, "direction": "up"}],
        "exit": [{"type": "ma_cross", "fast": 3, "slow": 5, "direction": "down"}],
        "sizing": {"mode": "fixedNotional", "notional": 2000},
    }
    a = run_replay(bars, rules, BASE)
    b = run_replay(bars, rules, BASE)
    assert a == b
    assert len(a["equityCurve"]) == len(bars) - 1


def test_breakout_then_stop():
    closes = [
        10, 10, 10, 10, 12, 12, 12, 11, 10.5, 10.2, 10, 9.5, 9, 8.5, 8, 8, 8, 8,
        8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8,
    ]
    bars = bars_from_closes(closes)
    rules = {
        "entry": [{"type": "break_high", "lookback": 3}],
        "exit": [{"type": "stop_pct", "pct": 10}],
        "sizing": {"mode": "fixedQty", "qty": 10},
    }
    result = run_replay(bars, rules, BASE)
    assert result["tradeCount"] >= 1
    buy = next(t for t in result["trades"] if t["side"] == "buy")
    sell = next(t for t in result["trades"] if t["side"] == "sell")
    assert buy["barIndex"] == 4
    assert sell["price"] < buy["price"]
    assert result["maxDrawdownPct"] >= 0


def test_hold_bars_exit():
    closes = [100 + (i if i < 5 else 5) for i in range(40)]
    closes[4] = 120
    for i in range(5, 40):
        closes[i] = 120
    bars = bars_from_closes(closes)
    rules = {
        "entry": [{"type": "break_high", "lookback": 3}],
        "exit": [{"type": "hold_bars", "bars": 3}],
        "sizing": {"mode": "fixedQty", "qty": 5},
    }
    result = run_replay(bars, rules, BASE)
    buy = next(t for t in result["trades"] if t["side"] == "buy")
    sell = next(t for t in result["trades"] if t["side"] == "sell")
    assert sell["barIndex"] - buy["barIndex"] == 3


def test_slip_bps_raises_buy_price():
    closes = [100.0] * 35
    closes[5] = 110
    bars = bars_from_closes(closes)
    rules = {
        "entry": [{"type": "break_high", "lookback": 3}],
        "exit": [{"type": "hold_bars", "bars": 2}],
        "sizing": {"mode": "fixedQty", "qty": 10},
    }
    no_slip = run_replay(bars, rules, {**BASE, "slipBps": 0})
    with_slip = run_replay(bars, rules, {**BASE, "slipBps": 50})
    buy0 = next(t for t in no_slip["trades"] if t["side"] == "buy")
    buy1 = next(t for t in with_slip["trades"] if t["side"] == "buy")
    assert buy1["price"] > buy0["price"]


def test_buy_hold_when_never_enters():
    closes = [50 + i for i in range(40)]
    bars = bars_from_closes(closes)
    rules = {
        "entry": [{"type": "break_high", "lookback": 50}],
        "exit": [{"type": "hold_bars", "bars": 1}],
        "sizing": {"mode": "fixedNotional", "notional": 1000},
    }
    result = run_replay(bars, rules, BASE)
    assert result["tradeCount"] == 0
    assert result["finalEquity"] == BASE["initialCash"]
    assert result["buyHoldReturnPct"] > 0
    last = result["equityCurve"][-1]
    assert last["buyHold"] > last["equity"]


def test_price_level_exit():
    closes = [
        100, 100, 100, 100, 115, 114, 113, 112, 111, 100, 99, 98, 97, 96, 95, 94,
        93, 92, 91, 90, 89, 88, 87, 86, 85, 84, 83, 82, 81, 80, 79,
    ]
    bars = bars_from_closes(closes)
    rules = {
        "entry": [{"type": "break_high", "lookback": 3}],
        "exit": [{"type": "price_level", "op": "lte", "price": 100}],
        "sizing": {"mode": "fixedQty", "qty": 10},
    }
    result = run_replay(bars, rules, BASE)
    sell = next(t for t in result["trades"] if t["side"] == "sell")
    assert sell["price"] <= 100
