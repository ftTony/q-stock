"""Educational mining catalog size and defaults."""

from __future__ import annotations

from app.strategy.factors.catalog import DEFAULT_SELECTED_IDS, list_catalog


def test_catalog_size_and_groups():
    cat = list_catalog()
    assert 28 <= len(cat) <= 40
    groups = {f["group"] for f in cat}
    assert groups >= {"momentum", "ma", "candle", "volatility", "volume", "position"}
    for f in cat:
        assert "defaultSelected" in f
        assert isinstance(f["defaultSelected"], bool)


def test_default_selected_count():
    cat = list_catalog()
    defaults = [f for f in cat if f["defaultSelected"]]
    assert len(defaults) == len(DEFAULT_SELECTED_IDS)
    assert {f["id"] for f in defaults} == set(DEFAULT_SELECTED_IDS)
    assert len(defaults) <= 8
