"""
Single-symbol daily rule replay (educational). Long-only.
Parity with src/lib/strategy/replay-engine.ts.
"""

from __future__ import annotations

import math
from typing import Any

from app.strategy.engine.replay_clauses import entry_clause_ok, exit_clause_hit

TRADING_DAYS = 252


def risk_ratios(
    *,
    equity: list[float],
    times: list[int],
    initial_cash: float,
    final_equity: float,
    max_drawdown_pct: float,
) -> dict[str, float | None]:
    rets: list[float] = []
    for i in range(1, len(equity)):
        prev = equity[i - 1]
        cur = equity[i]
        if prev > 0:
            rets.append(cur / prev - 1)

    sharpe_ratio: float | None = None
    if len(rets) >= 2:
        mean = sum(rets) / len(rets)
        var_sum = sum((r - mean) ** 2 for r in rets)
        std = math.sqrt(var_sum / (len(rets) - 1))
        if std > 1e-12:
            sharpe_ratio = (mean / std) * math.sqrt(TRADING_DAYS)

    calmar_ratio: float | None = None
    dd = max_drawdown_pct / 100
    if (
        dd > 1e-8
        and initial_cash > 0
        and final_equity > 0
        and len(times) >= 2
    ):
        ms = times[-1] - times[0]
        years = max(ms / (365.25 * 86_400_000), 1 / TRADING_DAYS)
        cagr = (final_equity / initial_cash) ** (1 / years) - 1
        calmar_ratio = cagr / dd

    return {
        "sharpeRatio": sharpe_ratio if sharpe_ratio is not None and math.isfinite(sharpe_ratio) else None,
        "calmarRatio": calmar_ratio if calmar_ratio is not None and math.isfinite(calmar_ratio) else None,
    }


def _sma(closes: list[float], end: int, period: int) -> float | None:
    if end + 1 < period:
        return None
    s = 0.0
    for i in range(end - period + 1, end + 1):
        s += closes[i]
    return s / period


def _crossed_up(
    prev_fast: float | None,
    prev_slow: float | None,
    fast: float | None,
    slow: float | None,
) -> bool:
    if prev_fast is None or prev_slow is None or fast is None or slow is None:
        return False
    return prev_fast <= prev_slow and fast > slow


def _crossed_down(
    prev_fast: float | None,
    prev_slow: float | None,
    fast: float | None,
    slow: float | None,
) -> bool:
    if prev_fast is None or prev_slow is None or fast is None or slow is None:
        return False
    return prev_fast >= prev_slow and fast < slow


def _entry_signal(
    rules: dict[str, Any],
    closes: list[float],
    i: int,
    rsi_cache: dict[int, list[float | None]],
) -> bool:
    entry = rules.get("entry") or []
    for clause in entry:
        extra = entry_clause_ok(clause, closes, i, rsi_cache)
        if extra is not None:
            if not extra:
                return False
            continue
        typ = clause.get("type")
        if typ == "ma_cross":
            fast = int(clause["fast"])
            slow = int(clause["slow"])
            f0 = _sma(closes, i - 1, fast)
            s0 = _sma(closes, i - 1, slow)
            f1 = _sma(closes, i, fast)
            s1 = _sma(closes, i, slow)
            ok = (
                _crossed_up(f0, s0, f1, s1)
                if clause.get("direction") == "up"
                else _crossed_down(f0, s0, f1, s1)
            )
            if not ok:
                return False
        elif typ == "break_high":
            lookback = int(clause["lookback"])
            if i < lookback:
                return False
            hi = max(closes[j] for j in range(i - lookback, i))
            if not (closes[i] > hi):
                return False
        elif typ == "price_vs_ma":
            period = int(clause["period"])
            ma = _sma(closes, i, period)
            if ma is None:
                return False
            if clause.get("op") == "gt":
                if not (closes[i] > ma):
                    return False
            else:
                if not (closes[i] < ma):
                    return False
        elif typ == "hold_bars":
            continue
        else:
            return False
    return True


def _exit_signal(
    rules: dict[str, Any],
    closes: list[float],
    i: int,
    pos: dict[str, Any],
    rsi_cache: dict[int, list[float | None]],
) -> bool:
    exit_clauses = rules.get("exit") or []
    for clause in exit_clauses:
        extra = exit_clause_hit(clause, closes, i, rsi_cache)
        if extra is True:
            return True
        if extra is False:
            continue
        typ = clause.get("type")
        if typ == "ma_cross":
            fast = int(clause["fast"])
            slow = int(clause["slow"])
            f0 = _sma(closes, i - 1, fast)
            s0 = _sma(closes, i - 1, slow)
            f1 = _sma(closes, i, fast)
            s1 = _sma(closes, i, slow)
            if clause.get("direction") == "down":
                if _crossed_down(f0, s0, f1, s1):
                    return True
            elif _crossed_up(f0, s0, f1, s1):
                return True
        elif typ == "stop_pct":
            pct = float(clause["pct"])
            if closes[i] <= pos["entry"] * (1 - pct / 100):
                return True
        elif typ == "take_profit_pct":
            pct = float(clause["pct"])
            if closes[i] >= pos["entry"] * (1 + pct / 100):
                return True
        elif typ == "hold_bars":
            bars = int(clause["bars"])
            if i - pos["entryIndex"] >= bars:
                return True
        elif typ == "price_level":
            price = float(clause["price"])
            if clause.get("op") == "lte":
                if closes[i] <= price:
                    return True
            elif closes[i] >= price:
                return True
        elif typ == "price_vs_ma":
            period = int(clause["period"])
            ma = _sma(closes, i, period)
            if ma is None:
                continue
            if clause.get("op") == "gt":
                if closes[i] > ma:
                    return True
            elif closes[i] < ma:
                return True
    return False


def _size_qty(rules: dict[str, Any], cash: float, price: float, entry: float) -> int:
    if not (price > 0):
        return 0
    sizing = rules.get("sizing") or {}
    mode = sizing.get("mode")
    if mode == "fixedQty" and sizing.get("qty"):
        return max(0, math.floor(float(sizing["qty"])))
    if mode == "fixedNotional" and sizing.get("notional"):
        n = min(float(sizing["notional"]), cash)
        return max(0, math.floor(n / price))
    if mode == "riskPercent" and sizing.get("riskPercent"):
        stop_dist = entry * 0.05
        if not (stop_dist > 0):
            return 0
        budget = cash * (float(sizing["riskPercent"]) / 100)
        return max(0, math.floor(budget / stop_dist))
    return max(0, math.floor((cash * 0.1) / price))


def run_replay(
    bars: list[dict[str, Any]],
    rules_raw: Any,
    assumptions: dict[str, Any],
) -> dict[str, Any]:
    rules = rules_raw if isinstance(rules_raw, dict) else {}
    closes = [float(b["c"]) for b in bars]
    slip = 1 + float(assumptions.get("slipBps", 0)) / 10000
    cash = float(assumptions["initialCash"])
    pos: dict[str, Any] | None = None
    trades: list[dict[str, Any]] = []
    equity_curve: list[dict[str, Any]] = []
    peak = cash
    max_dd = 0.0
    last_entry_bar = -999
    constraints = rules.get("constraints") or {}
    cooldown = int(constraints.get("cooldownBars") or 0)
    rsi_cache: dict[int, list[float | None]] = {}

    start_close = closes[0] if closes else 0.0
    bh_shares = cash / (start_close * slip) if start_close > 0 else 0.0

    for i in range(1, len(bars)):
        px = closes[i] * slip
        mark = closes[i]
        if pos and _exit_signal(rules, closes, i, pos, rsi_cache):
            cash += pos["qty"] * (mark / slip)
            trades.append(
                {
                    "side": "sell",
                    "barIndex": i,
                    "time": bars[i]["t"],
                    "price": mark / slip,
                    "qty": pos["qty"],
                }
            )
            pos = None
        elif (
            not pos
            and i - last_entry_bar > cooldown
            and _entry_signal(rules, closes, i, rsi_cache)
        ):
            qty = _size_qty(rules, cash, px, mark)
            if qty > 0 and cash >= qty * px:
                cash -= qty * px
                pos = {"qty": qty, "entry": px, "entryIndex": i}
                last_entry_bar = i
                trades.append(
                    {
                        "side": "buy",
                        "barIndex": i,
                        "time": bars[i]["t"],
                        "price": px,
                        "qty": qty,
                    }
                )

        equity = cash + (pos["qty"] * mark if pos else 0)
        buy_hold = bh_shares * mark
        peak = max(peak, equity)
        if peak > 0:
            max_dd = max(max_dd, ((peak - equity) / peak) * 100)
        equity_curve.append({"t": bars[i]["t"], "equity": equity, "buyHold": buy_hold})

    if pos and bars:
        last = bars[-1]
        cash += pos["qty"] * float(last["c"])
        trades.append(
            {
                "side": "sell",
                "barIndex": len(bars) - 1,
                "time": last["t"],
                "price": float(last["c"]),
                "qty": pos["qty"],
            }
        )
        pos = None

    initial_cash = float(assumptions["initialCash"])
    final_equity = cash
    total_return_pct = ((final_equity - initial_cash) / initial_cash) * 100
    end_bh = equity_curve[-1]["buyHold"] if equity_curve else initial_cash
    buy_hold_return_pct = ((end_bh - initial_cash) / initial_cash) * 100

    rounds: list[float] = []
    open_px: float | None = None
    for tr in trades:
        if tr["side"] == "buy":
            open_px = float(tr["price"])
        elif open_px is not None:
            rounds.append((float(tr["price"]) - open_px) / open_px)
            open_px = None

    wins = [r for r in rounds if r > 0]
    losses = [r for r in rounds if r <= 0]
    win_rate = (len(wins) / len(rounds) * 100) if rounds else None
    avg_win = sum(wins) / len(wins) if wins else 0.0
    avg_loss = abs(sum(losses) / len(losses)) if losses else 0.0
    if avg_loss > 0:
        avg_win_loss_ratio: float | None = avg_win / avg_loss
    elif wins:
        avg_win_loss_ratio = None
    else:
        avg_win_loss_ratio = None

    ratios = risk_ratios(
        equity=[p["equity"] for p in equity_curve],
        times=[p["t"] for p in equity_curve],
        initial_cash=initial_cash,
        final_equity=final_equity,
        max_drawdown_pct=max_dd,
    )

    return {
        "initialCash": initial_cash,
        "finalEquity": final_equity,
        "totalReturnPct": total_return_pct,
        "maxDrawdownPct": max_dd,
        "tradeCount": len(rounds),
        "winRate": win_rate,
        "avgWinLossRatio": avg_win_loss_ratio,
        "buyHoldReturnPct": buy_hold_return_pct,
        "sharpeRatio": ratios["sharpeRatio"],
        "calmarRatio": ratios["calmarRatio"],
        "trades": trades,
        "equityCurve": equity_curve,
    }
