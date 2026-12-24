"""List / parse param-grid knobs — parity with mutate-param.ts."""

from __future__ import annotations

from typing import Any

PRESETS: dict[str, list[float]] = {
    "fast": [5, 10, 20],
    "slow": [20, 60, 120],
    "period": [10, 20, 60],
    "lookback": [10, 20, 60],
    "bars": [5, 10, 20],
    "pct": [5, 10, 15],
    "level": [20, 30, 70],
}


def _keys_for_clause(clause: dict[str, Any]) -> list[str]:
    t = clause.get("type")
    if t == "ma_cross":
        return ["fast", "slow"]
    if t == "price_vs_ma":
        return ["period"]
    if t == "break_high":
        return ["lookback"]
    if t == "hold_bars":
        return ["bars"]
    if t in {"stop_pct", "take_profit_pct"}:
        return ["pct"]
    if t == "rsi_threshold":
        return ["period", "level"]
    if t in {"momentum_pct", "drawdown_from_high"}:
        return ["lookback", "pct"]
    return []


def _clause_label(clause: dict[str, Any], key: str) -> str:
    t = clause.get("type")
    if t == "ma_cross":
        return (
            f"MA cross fast ({clause.get('fast')})"
            if key == "fast"
            else f"MA cross slow ({clause.get('slow')})"
        )
    if t == "price_vs_ma":
        return f"MA period ({clause.get('period')})"
    if t == "break_high":
        return f"Break lookback ({clause.get('lookback')})"
    if t == "hold_bars":
        return f"Hold bars ({clause.get('bars')})"
    if t == "stop_pct":
        return f"Stop % ({clause.get('pct')})"
    if t == "take_profit_pct":
        return f"Take profit % ({clause.get('pct')})"
    if t == "rsi_threshold":
        return (
            f"RSI period ({clause.get('period')})"
            if key == "period"
            else f"RSI level ({clause.get('level')})"
        )
    if t == "momentum_pct":
        return (
            f"Momentum lookback ({clause.get('lookback')})"
            if key == "lookback"
            else f"Momentum % ({clause.get('pct')})"
        )
    if t == "drawdown_from_high":
        return (
            f"Drawdown lookback ({clause.get('lookback')})"
            if key == "lookback"
            else f"Drawdown % ({clause.get('pct')})"
        )
    return key


def list_tunable_params(rules: dict[str, Any]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for section in ("entry", "exit"):
        clauses = rules.get(section)
        if not isinstance(clauses, list):
            continue
        for index, clause in enumerate(clauses):
            if not isinstance(clause, dict):
                continue
            for key in _keys_for_clause(clause):
                try:
                    current = float(clause[key])
                except (KeyError, TypeError, ValueError):
                    continue
                if current != current:  # NaN
                    continue
                out.append(
                    {
                        "id": f"{section}.{index}.{key}",
                        "section": section,
                        "index": index,
                        "key": key,
                        "label": _clause_label(clause, key),
                        "current": current,
                        "presets": PRESETS.get(key, [current]),
                    }
                )
    return out


def parse_param_values(raw: Any, max_n: int = 5) -> list[float]:
    if not isinstance(raw, list):
        raise ValueError("values must be an array")
    nums: list[float] = []
    seen: set[float] = set()
    for v in raw:
        try:
            n = float(v)
        except (TypeError, ValueError):
            continue
        if not (n > 0) or n != n:
            continue
        if n in seen:
            continue
        seen.add(n)
        nums.append(n)
        if len(nums) >= max_n:
            break
    if len(nums) < 2:
        raise ValueError("Need 2–5 distinct positive values")
    return nums
