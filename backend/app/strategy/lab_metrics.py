"""Slim metrics for lab compare / grid / basket payloads."""

from __future__ import annotations

from typing import Any

from app.strategy.bars import downsample_equity


def pick_metrics(result: dict[str, Any]) -> dict[str, Any]:
    return {
        "totalReturnPct": result["totalReturnPct"],
        "maxDrawdownPct": result["maxDrawdownPct"],
        "buyHoldReturnPct": result["buyHoldReturnPct"],
        "winRate": result["winRate"],
        "tradeCount": result["tradeCount"],
        "sharpeRatio": result["sharpeRatio"],
        "calmarRatio": result["calmarRatio"],
    }


def slim_equity(result: dict[str, Any]) -> list[dict[str, Any]]:
    return downsample_equity(
        [
            {"t": p["t"], "equity": p["equity"], "buyHold": p["buyHold"]}
            for p in result.get("equityCurve") or []
        ]
    )


def apply_param_value(rules: dict[str, Any], param_id: str, value: float) -> dict[str, Any]:
    """param_id format: entry.0.fast | exit.1.pct"""
    import copy

    out = copy.deepcopy(rules)
    parts = param_id.split(".")
    if len(parts) != 3:
        return out
    section, index_s, key = parts
    try:
        index = int(index_s)
    except ValueError:
        return out
    clauses = out.get(section)
    if not isinstance(clauses, list) or index < 0 or index >= len(clauses):
        return out
    clause = dict(clauses[index])
    clause[key] = value
    clauses[index] = clause
    out[section] = clauses
    return out
