from app.services.market.market_names import (
    enrich_search_results_seeded,
    needs_search_name_enrichment,
    seeded_display_name,
)


def test_seeded_display_name_zh_and_en():
    assert seeded_display_name("NVDA", "stock", "zh-CN") == "英伟达"
    assert seeded_display_name("AAPL", "stock", "en") == "Apple Inc."
    assert seeded_display_name("00700", "hk", "zh-CN") == "腾讯控股"


def test_enrich_replaces_vendor_suffix():
    rows = [
        {
            "symbol": "NVDA",
            "assetType": "stock",
            "description": "NVDA (Longbridge)",
        }
    ]
    assert needs_search_name_enrichment(rows[0], "zh-CN")
    out = enrich_search_results_seeded(rows, "zh-CN")
    assert out[0]["description"] == "英伟达"
