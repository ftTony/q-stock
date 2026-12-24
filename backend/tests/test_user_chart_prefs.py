"""Unit tests for chart prefs normalize + LWW timestamp parse."""

from __future__ import annotations

from app.services.user_chart_prefs import (
    MAX_INDICATOR_FAVORITES,
    normalize_chart_prefs,
    parse_iso_ms,
)


def test_normalize_empty() -> None:
    prefs = normalize_chart_prefs(None)
    assert prefs["indicatorFavorites"] == []
    assert isinstance(prefs["updatedAt"], str)


def test_normalize_caps_and_filters() -> None:
    raw = {
        "indicatorFavorites": ["a", "", 1, "b"] + [f"x{i}" for i in range(40)],
        "updatedAt": "2026-01-01T00:00:00.000Z",
    }
    prefs = normalize_chart_prefs(raw)
    assert "" not in prefs["indicatorFavorites"]
    assert all(isinstance(x, str) for x in prefs["indicatorFavorites"])
    assert len(prefs["indicatorFavorites"]) <= MAX_INDICATOR_FAVORITES
    assert prefs["updatedAt"] == "2026-01-01T00:00:00.000Z"


def test_parse_iso_ms_lww_order() -> None:
    older = parse_iso_ms("2020-01-01T00:00:00.000Z")
    newer = parse_iso_ms("2026-06-01T12:00:00.000Z")
    assert newer > older
    assert parse_iso_ms("not-a-date") == 0.0
