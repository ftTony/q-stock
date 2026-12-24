"""IC / IR / score ranking for educational factor mining."""

from __future__ import annotations

import math
from typing import Any

from app.strategy.factors.catalog import catalog_by_id
from app.strategy.factors.series import factor_series


def _pearson(xs: list[float], ys: list[float]) -> float | None:
    n = len(xs)
    if n < 8:
        return None
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    dy = math.sqrt(sum((y - my) ** 2 for y in ys))
    if dx < 1e-12 or dy < 1e-12:
        return None
    return num / (dx * dy)


def _next_day_returns(closes: list[float]) -> list[float | None]:
    out: list[float | None] = [None] * len(closes)
    for i in range(len(closes) - 1):
        if closes[i]:
            out[i] = closes[i + 1] / closes[i] - 1
    return out


def compute_factor_ranking(
    factor_id: str,
    bars_by_symbol: dict[str, list[dict[str, Any]]],
) -> dict[str, Any]:
    cat = catalog_by_id().get(factor_id)
    if not cat:
        return {
            "id": factor_id,
            "status": "unknown",
            "direction": None,
            "score": None,
            "ic": None,
            "ir": None,
            "coverage": 0,
        }

    daily_ics: list[float] = []
    covered = 0
    total_slots = 0

    for _sym, bars in bars_by_symbol.items():
        if len(bars) < 40:
            continue
        closes = [float(b["c"]) for b in bars]
        series = factor_series(factor_id, bars, cat.get("params") or {})
        rets = _next_day_returns(closes)
        # Cross-sectional IC needs multiple symbols; for single-symbol universe
        # use time-series IC (factor_t vs ret_t).
        xs: list[float] = []
        ys: list[float] = []
        for i, (f, r) in enumerate(zip(series, rets)):
            total_slots += 1
            if f is None or r is None:
                continue
            covered += 1
            xs.append(float(f))
            ys.append(float(r))
        ic = _pearson(xs, ys)
        if ic is not None:
            daily_ics.append(ic)

    if not daily_ics:
        return {
            "id": factor_id,
            "name": cat["name"],
            "group": cat["group"],
            "status": "insufficient",
            "direction": None,
            "score": None,
            "ic": None,
            "ir": None,
            "coverage": 0,
        }

    # For multi-symbol we'd average cross-sectional IC each day; here mean of per-symbol TS IC.
    mean_ic = sum(daily_ics) / len(daily_ics)
    if len(daily_ics) >= 2:
        var = sum((x - mean_ic) ** 2 for x in daily_ics) / (len(daily_ics) - 1)
        std = math.sqrt(var)
        ir = mean_ic / std if std > 1e-12 else None
    else:
        ir = None

    direction = "long_high" if mean_ic >= 0 else "long_low"
    score = abs(mean_ic) * 100
    if ir is not None:
        score = abs(mean_ic) * 50 + abs(ir) * 10

    coverage = covered / total_slots if total_slots else 0
    return {
        "id": factor_id,
        "name": cat["name"],
        "group": cat["group"],
        "status": "ok",
        "direction": direction,
        "score": round(score, 4),
        "ic": round(mean_ic, 6),
        "ir": round(ir, 6) if ir is not None else None,
        "coverage": round(coverage, 4),
    }


def _corr_matrix(ids: list[str], bars_by_symbol: dict[str, list[dict[str, Any]]]) -> dict[str, Any]:
    """Pairwise correlation of factor series (pooled first symbol with enough bars)."""
    bars = None
    for b in bars_by_symbol.values():
        if len(b) >= 60:
            bars = b
            break
    if not bars:
        return {"status": "insufficient", "ids": ids, "matrix": []}

    cat = catalog_by_id()
    series_map: dict[str, list[float]] = {}
    for fid in ids:
        meta = cat.get(fid)
        if not meta:
            continue
        raw = factor_series(fid, bars, meta.get("params") or {})
        series_map[fid] = [float(x) if x is not None else float("nan") for x in raw]

    matrix: list[list[float | None]] = []
    for a in ids:
        row: list[float | None] = []
        for b in ids:
            if a not in series_map or b not in series_map:
                row.append(None)
                continue
            xs: list[float] = []
            ys: list[float] = []
            for x, y in zip(series_map[a], series_map[b]):
                if math.isnan(x) or math.isnan(y):
                    continue
                xs.append(x)
                ys.append(y)
            row.append(_pearson(xs, ys))
        matrix.append(row)
    return {"status": "ok", "ids": ids, "matrix": matrix}


def rank_factors(
    factor_ids: list[str],
    bars_by_symbol: dict[str, list[dict[str, Any]]],
    *,
    corr_threshold: float = 0.7,
    finalist_limit: int = 5,
) -> dict[str, Any]:
    ranked = [compute_factor_ranking(fid, bars_by_symbol) for fid in factor_ids]
    ranked.sort(
        key=lambda r: (r.get("score") is not None, r.get("score") or 0),
        reverse=True,
    )
    corr = _corr_matrix([r["id"] for r in ranked if r.get("status") == "ok"], bars_by_symbol)

    selected: list[str] = []
    ok_ids = [r["id"] for r in ranked if r.get("status") == "ok"]
    id_index = {fid: i for i, fid in enumerate(corr.get("ids") or [])}
    matrix = corr.get("matrix") or []

    for fid in ok_ids:
        if len(selected) >= finalist_limit:
            break
        conflict = False
        for other in selected:
            i = id_index.get(fid)
            j = id_index.get(other)
            if i is None or j is None:
                continue
            cell = matrix[i][j] if i < len(matrix) and j < len(matrix[i]) else None
            if cell is not None and abs(cell) >= corr_threshold:
                conflict = True
                break
        if not conflict:
            selected.append(fid)

    for row in ranked:
        row["selected"] = row["id"] in selected

    return {
        "ranking": ranked,
        "correlation": corr,
        "finalists": selected,
        "corrThreshold": corr_threshold,
        "finalistLimit": finalist_limit,
    }
