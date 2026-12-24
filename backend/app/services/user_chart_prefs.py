"""Normalize User.chartPrefs JSON blob (indicator favorites + LWW timestamp)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

MAX_INDICATOR_FAVORITES = 32
EPOCH_ISO = datetime(1970, 1, 1, tzinfo=timezone.utc).isoformat().replace(
    "+00:00", "Z"
)


def empty_chart_prefs() -> dict[str, Any]:
    return {"indicatorFavorites": [], "updatedAt": EPOCH_ISO}


def normalize_chart_prefs(raw: Any) -> dict[str, Any]:
    empty = empty_chart_prefs()
    if not isinstance(raw, dict):
        return empty
    ids_raw = raw.get("indicatorFavorites")
    ids: list[str] = []
    if isinstance(ids_raw, list):
        for v in ids_raw:
            if isinstance(v, str) and v.strip():
                ids.append(v.strip())
            if len(ids) >= MAX_INDICATOR_FAVORITES:
                break
    updated = raw.get("updatedAt")
    updated_at = (
        updated
        if isinstance(updated, str) and updated.strip()
        else empty["updatedAt"]
    )
    return {"indicatorFavorites": ids, "updatedAt": updated_at}


def parse_iso_ms(value: str) -> float:
    """Parse ISO timestamp to epoch ms; invalid → 0."""
    if not value:
        return 0.0
    try:
        text = value.replace("Z", "+00:00")
        return datetime.fromisoformat(text).timestamp() * 1000
    except ValueError:
        return 0.0
