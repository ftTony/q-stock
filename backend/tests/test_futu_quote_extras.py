from app.services.market.futu_market import _apply_snapshot_extras


def test_apply_snapshot_extras_maps_rail_fields():
    quote: dict = {}
    _apply_snapshot_extras(
        quote,
        {
            "turnover": "1.2e9",
            "bid_price": 74.6,
            "ask_price": 74.65,
            "bid_vol": 100,
            "ask_vol": 200,
            "circular_market_val": 0,
            "total_market_val": 2.1e12,
            "pe_ttm_ratio": -12.5,
            "pe_ratio": 18.2,
            "pb_ratio": 3.4,
            "highest52weeks_price": 120.5,
            "lowest52weeks_price": 60.1,
            "beta": 1.15,
            "outstanding_shares": 9.1e9,
            "amplitude": 2.76,
        },
    )
    assert quote["turnover"] == 1.2e9
    assert quote["bid"] == 74.6
    assert quote["ask"] == 74.65
    assert quote["bidSize"] == 100
    assert quote["askSize"] == 200
    assert quote["marketCap"] == 2.1e12
    assert quote["peTtm"] == -12.5
    assert quote["peStatic"] == 18.2
    assert quote["pb"] == 3.4
    assert quote["week52High"] == 120.5
    assert quote["week52Low"] == 60.1
    assert quote["beta"] == 1.15
    assert quote["sharesOutstanding"] == 9.1e9
    assert quote["amplitude"] == 2.76


def test_apply_snapshot_extras_prefers_circular_cap():
    quote: dict = {}
    _apply_snapshot_extras(
        quote,
        {
            "circular_market_val": 1.5e12,
            "total_market_val": 2.1e12,
        },
    )
    assert quote["marketCap"] == 1.5e12
