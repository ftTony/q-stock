"""Screener filters / sort / page shape (parity with TS screener-model)."""

from __future__ import annotations

import json
import math
from typing import Any, Literal

ScreenerMarket = Literal["stock", "hk", "cn"]
SortDirection = Literal["asc", "desc"]

SCREENER_FACTORS: tuple[str, ...] = (
    "price",
    "percentChange",
    "marketCap",
    "floatMarketCap",
    "netProfit",
    "netAssets",
    "revenue",
    "roe",
    "netProfitMargin",
    "grossMargin",
    "debtRatio",
    "netProfitGrowth",
    "revenueGrowth",
    "change5d",
    "change20d",
    "position52w",
    "dividendYield",
    "dividendYieldTtm",
    "eps",
    "netAssetPerShare",
    "peTtm",
    "peStatic",
    "pb",
    "turnover",
    "volume",
    "turnoverRate",
    "volumeRatio",
    "bidAskRatio",
    "amplitude",
)

SCREENER_SORT_FIELDS: frozenset[str] = frozenset(
    {
        "symbol",
        "name",
        *SCREENER_FACTORS,
        "change",
        "open",
        "high",
        "low",
        "previousClose",
        "bidPrice",
        "askPrice",
        "bidSize",
        "askSize",
    }
)

_PRESETS = frozenset({"all", "up", "down", "up3", "down3"})

_LEGACY_RANGES: tuple[tuple[str, str, str], ...] = (
    ("minPrice", "price", "min"),
    ("maxPrice", "price", "max"),
    ("minChange", "percentChange", "min"),
    ("maxChange", "percentChange", "max"),
    ("minTurnover", "turnover", "min"),
    ("minTurnoverRate", "turnoverRate", "min"),
    ("minVolumeRatio", "volumeRatio", "min"),
    ("minMarketCap", "marketCap", "min"),
    ("minPe", "peTtm", "min"),
    ("maxPe", "peTtm", "max"),
    ("minAmplitude", "amplitude", "min"),
    ("minChange5d", "change5d", "min"),
)


def parse_screener_market(raw: str | None) -> ScreenerMarket:
    if raw in {"hk", "cn"}:
        return raw  # type: ignore[return-value]
    return "stock"


def parse_sort_field(raw: str | None) -> str:
    return raw if raw in SCREENER_SORT_FIELDS else "percentChange"


def parse_number(value: str | None) -> float | None:
    if value is None or not str(value).strip():
        return None
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return n if math.isfinite(n) else None


def _clean_range(raw: Any) -> dict[str, float] | None:
    if not isinstance(raw, dict):
        return None
    out: dict[str, float] = {}
    for side in ("min", "max"):
        v = raw.get(side)
        if isinstance(v, (int, float)) and math.isfinite(float(v)):
            out[side] = float(v)
    return out or None


def parse_filters(params: dict[str, str | None]) -> dict[str, Any]:
    preset_raw = params.get("preset") or "all"
    preset = preset_raw if preset_raw in _PRESETS else "all"
    ranges: dict[str, dict[str, float]] = {}
    encoded = params.get("ranges")
    if encoded:
        try:
            parsed = json.loads(encoded)
            if isinstance(parsed, dict):
                for field in SCREENER_FACTORS:
                    cleaned = _clean_range(parsed.get(field))
                    if cleaned:
                        ranges[field] = cleaned
        except (json.JSONDecodeError, TypeError):
            pass
    for param, field, side in _LEGACY_RANGES:
        value = parse_number(params.get(param))
        if value is None:
            continue
        ranges.setdefault(field, {})[side] = value
    out: dict[str, Any] = {"preset": preset}
    if ranges:
        out["ranges"] = ranges
    return out


def _min_ok(value: float | None, bound: float | None) -> bool:
    return bound is None or (value is not None and math.isfinite(value) and value >= bound)


def _max_ok(value: float | None, bound: float | None) -> bool:
    return bound is None or (value is not None and math.isfinite(value) and value <= bound)


def range_matches(row: dict[str, Any], field: str, rng: dict[str, float] | None) -> bool:
    if not rng:
        return True
    raw = row.get(field)
    value = float(raw) if isinstance(raw, (int, float)) else None
    return _min_ok(value, rng.get("min")) and _max_ok(value, rng.get("max"))


def filter_screener_rows(
    rows: list[dict[str, Any]], filters: dict[str, Any]
) -> list[dict[str, Any]]:
    preset = filters.get("preset") or "all"
    ranges: dict[str, dict[str, float]] = filters.get("ranges") or {}
    out: list[dict[str, Any]] = []
    for row in rows:
        pct = float(row.get("percentChange") or 0)
        if preset == "up" and pct <= 0:
            continue
        if preset == "down" and pct >= 0:
            continue
        if preset == "up3" and pct < 3:
            continue
        if preset == "down3" and pct > -3:
            continue
        if any(not range_matches(row, field, ranges.get(field)) for field in SCREENER_FACTORS):
            continue
        out.append(row)
    return out


def sort_screener_rows(
    rows: list[dict[str, Any]],
    field: str,
    direction: SortDirection,
) -> list[dict[str, Any]]:
    sign = 1 if direction == "asc" else -1

    def text_key(row: dict[str, Any]) -> str:
        if field == "symbol":
            return str(row.get("symbol") or "")
        return str(row.get("nameZh") or row.get("name") or row.get("symbol") or "")

    if field in {"symbol", "name"}:
        return sorted(rows, key=lambda r: text_key(r), reverse=direction == "desc")

    def num_key(row: dict[str, Any]) -> float:
        v = row.get(field)
        if isinstance(v, (int, float)) and math.isfinite(float(v)):
            return float(v)
        return float("-inf")

    return sorted(rows, key=lambda r: sign * num_key(r))
