from __future__ import annotations

from app.services.market.futu_short import map_futu_short_item


def test_map_us_short_percent_and_close() -> None:
    row = map_futu_short_item(
        {
            "timestamp_str": "2026-11-20",
            "short_percent": 15.103,
            "close_price": 342.56,
            "total_shares_short": 12_187_196,
            "volume": 80_692_545,
        }
    )
    assert row == {
        "timestamp": "2026-11-20",
        "rate": 15.103,
        "close": 342.56,
        "amount": 12_187_196,
        "totalAmount": 80_692_545,
        "balance": None,
    }


def test_map_hk_share_ratio_when_percent_missing() -> None:
    row = map_futu_short_item(
        {
            "timestamp_str": "2026-11-23",
            "shares_traded": 10_000,
            "short_sell_shares_traded": 1_500,
            "close_price": 334.8,
            "short_sell_turnover": 657_993_820,
        }
    )
    assert row is not None
    assert row["rate"] == 15.0
    assert row["close"] == 334.8
    assert row["amount"] == 1_500
    assert row["totalAmount"] == 657_993_820


def test_map_returns_none_without_date() -> None:
    assert map_futu_short_item({"close_price": 1, "short_percent": 2}) is None
