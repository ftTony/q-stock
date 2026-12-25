from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, patch

import pytest

from app.services.market.fuyao import fuyao_candles, fuyao_quote, fuyao_search
from app.services.market.providers import ProviderError


def test_fuyao_quote_stock_snapshot() -> None:
    row = {
        "thscode": "600519.SH",
        "last_price": 1800.0,
        "prev_price": 1780.0,
        "price_change": 20.0,
        "price_change_ratio_pct": 1.12,
        "high_price": 1810.0,
        "low_price": 1770.0,
        "open_price": 1785.0,
        "volume": 1000,
        "turnover": 1_800_000,
    }
    with (
        patch(
            "app.services.market.fuyao.client.has_fuyao_creds",
            return_value=True,
        ),
        patch(
            "app.services.market.fuyao.client.fuyao_snapshot",
            new_callable=AsyncMock,
            return_value=[row],
        ),
    ):
        q = asyncio.run(fuyao_quote("600519.SH"))

    assert q["symbol"] == "600519.SH"
    assert q["price"] == 1800.0
    assert q["percentChange"] == 1.12
    assert q["source"] == "fuyao"


def test_fuyao_quote_requires_key() -> None:
    with patch(
        "app.services.market.fuyao.client.has_fuyao_creds",
        return_value=False,
    ):
        with pytest.raises(ProviderError):
            asyncio.run(fuyao_quote("600519.SH"))


def test_fuyao_candles_daily_only() -> None:
    bars_raw = [
        {
            "date_ms": 1_700_000_000_000,
            "open_price": 10,
            "high_price": 12,
            "low_price": 9,
            "close_price": 11,
            "volume": 100,
        }
    ]
    with (
        patch(
            "app.services.market.fuyao.client.has_fuyao_creds",
            return_value=True,
        ),
        patch(
            "app.services.market.fuyao.client.fuyao_historical_daily",
            new_callable=AsyncMock,
            return_value=bars_raw,
        ),
    ):
        bars = asyncio.run(
            fuyao_candles(
                "600519",
                interval="D",
                frm=1_699_000_000,
                to=1_701_000_000,
            )
        )

    assert len(bars) == 1
    assert bars[0]["close"] == 11.0

    with patch(
        "app.services.market.fuyao.client.has_fuyao_creds",
        return_value=True,
    ):
        with pytest.raises(ProviderError):
            asyncio.run(fuyao_candles("600519", interval="5", frm=0, to=1))


def test_fuyao_search_maps_hits() -> None:
    with (
        patch(
            "app.services.market.fuyao.client.has_fuyao_creds",
            return_value=True,
        ),
        patch(
            "app.services.market.fuyao.client.fuyao_search_tickers",
            new_callable=AsyncMock,
            return_value=[
                {"thscode": "600519.SH", "name": "贵州茅台"},
                {"thscode": "BAD", "name": "skip"},
            ],
        ),
    ):
        hits = asyncio.run(fuyao_search("茅台"))

    assert len(hits) == 1
    assert hits[0]["symbol"] == "600519.SH"
    assert hits[0]["description"] == "贵州茅台"
