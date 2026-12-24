from __future__ import annotations

import pytest

from app.services.market.futu_rank import (
    futu_hot_list_market,
    futu_rank_markets,
    map_futu_top_mover,
)


def test_futu_rank_markets_maps_equity_tabs() -> None:
    assert futu_rank_markets("stock") == ["US"]
    assert futu_rank_markets("hk") == ["HK"]
    assert futu_rank_markets("cn") == ["SH", "SZ"]


def test_futu_hot_list_uses_merged_cn() -> None:
    assert futu_hot_list_market("cn") == "CN"
    assert futu_hot_list_market("hk") == "HK"


def test_map_futu_top_mover_maps_percent_and_price() -> None:
    q = map_futu_top_mover(
        {
            "code": "US.AAPL",
            "name": "Apple",
            "cur_price": "190.5",
            "change_ratio": "1.25",
            "change_amount": "2.35",
            "volume": "1000",
            "turnover": "200000",
        },
        "stock",
    )
    assert q is not None
    assert q["symbol"] == "AAPL"
    assert q["assetType"] == "stock"
    assert q["price"] == 190.5
    assert q["percentChange"] == 1.25
    assert q["change"] == 2.35
    assert q["name"] == "Apple"
    assert q["source"] == "futu"


def test_map_futu_top_mover_drops_invalid() -> None:
    assert map_futu_top_mover({"code": "US.X", "cur_price": "0"}, "stock") is None
    assert map_futu_top_mover({"cur_price": "10"}, "stock") is None


def test_futu_rank_markets_rejects_crypto() -> None:
    with pytest.raises(ValueError):
        futu_rank_markets("crypto")
