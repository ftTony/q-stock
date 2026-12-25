from __future__ import annotations

import asyncio

import pytest

from app.services.market.futu_http import build_quote_ws_auth_data
from app.services.market import futu_http as fh
from app.services.market.quote_ws_map import (
    from_futu_push_code,
    map_order_book_frame,
    map_quote_frame,
    map_ticker_frame,
    to_futu_push_code,
)


def test_to_futu_push_code_equities() -> None:
    assert to_futu_push_code("AAPL", "stock") == "US.AAPL"
    assert to_futu_push_code("00700", "hk") == "HK.00700"
    assert to_futu_push_code("000001.SH", "cn") == "SH.000001"
    assert to_futu_push_code("SSEC", "cn") == "SH.000001"
    assert to_futu_push_code("SPX", "stock") == "US..SPX"


def test_from_futu_push_code() -> None:
    assert from_futu_push_code("US.AAPL") == ("stock", "AAPL")
    assert from_futu_push_code("HK.00700") == ("hk", "00700")
    assert from_futu_push_code("SH.000001") == ("cn", "000001.SH")
    assert from_futu_push_code("US..SPX") == ("stock", "SPX")


def test_map_quote_frame() -> None:
    q = map_quote_frame(
        "US.AAPL",
        {
            "data_time_ms": 1_700_000_000_000,
            "last_price": 180.5,
            "prev_close_price": 180.0,
            "open_price": 179.0,
            "high_price": 181.0,
            "low_price": 178.5,
            "volume": 1000,
        },
    )
    assert q is not None
    assert q["symbol"] == "AAPL"
    assert q["assetType"] == "stock"
    assert q["price"] == 180.5
    assert abs(q["percentChange"] - (0.5 / 180.0 * 100)) < 1e-6
    assert q["source"] == "futu"


def test_map_order_book_and_ticker() -> None:
    book = map_order_book_frame(
        "HK.00700",
        {
            "bid_list": [{"price": 320.0, "volume": 800, "order_count": 2}],
            "ask_list": [{"price": 320.2, "volume": 1000, "order_count": 3}],
        },
    )
    assert book is not None
    assert book["symbol"] == "00700"
    assert book["book"]["bids"][0]["orderNum"] == 2

    ticks = map_ticker_frame(
        "US.AAPL",
        {
            "ticker_list": [
                {
                    "time_ms": 1_700_000_000_123,
                    "direction": "BUY",
                    "price": 180.12,
                    "volume": 100,
                }
            ]
        },
    )
    assert ticks is not None
    assert ticks["mode"] == "append"
    assert ticks["trades"][0]["direction"] == "up"


def test_ws_auth_payload_bearer(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(
        fh,
        "_resolve_creds",
        lambda store=None: {"mode": "bearer", "accessToken": "tok_abc"},
    )
    data = asyncio.run(build_quote_ws_auth_data())
    assert data["auth_type"] == "oauth2"
    assert data["authorization"] == "Bearer tok_abc"
