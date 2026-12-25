from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.market.okx import okx_candles, okx_quote, okx_search, to_inst_id
from app.services.market.providers import ProviderError


def test_to_inst_id_strips_usdt_suffix() -> None:
    assert to_inst_id("BTCUSDT") == "BTC-USDT"
    assert to_inst_id("BTC") == "BTC-USDT"
    assert to_inst_id("ethusdt") == "ETH-USDT"


def test_okx_quote_maps_ticker() -> None:
    mock_res = MagicMock()
    mock_res.is_success = True
    mock_res.json.return_value = {
        "code": "0",
        "data": [
            {
                "last": "50000",
                "open24h": "49000",
                "high24h": "51000",
                "low24h": "48000",
                "vol24h": "100",
                "volCcy24h": "5000000",
                "bidPx": "49999",
                "askPx": "50001",
                "ts": "1700000000000",
            }
        ],
    }
    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.get = AsyncMock(return_value=mock_res)

    with patch("app.services.market.okx.httpx.AsyncClient", return_value=mock_client):
        q = asyncio.run(okx_quote("BTCUSDT"))

    assert q["symbol"] == "BTCUSDT"
    assert q["price"] == 50000.0
    assert q["change"] == 1000.0
    assert q["source"] == "okx"
    assert q["high"] == 51000.0


def test_okx_candles_daily() -> None:
    ts_ms = 1_700_000_000_000
    mock_res = MagicMock()
    mock_res.is_success = True
    mock_res.json.return_value = {
        "code": "0",
        "data": [
            [str(ts_ms), "1", "2", "0.5", "1.5", "10"],
        ],
    }
    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.get = AsyncMock(return_value=mock_res)

    with patch("app.services.market.okx.httpx.AsyncClient", return_value=mock_client):
        bars = asyncio.run(
            okx_candles(
                "BTCUSDT",
                interval="D",
                frm=ts_ms // 1000 - 10,
                to=ts_ms // 1000 + 10,
            )
        )

    assert len(bars) == 1
    assert bars[0]["open"] == 1.0
    assert bars[0]["close"] == 1.5
    assert bars[0]["time"] == ts_ms // 1000


def test_okx_quote_raises_on_empty() -> None:
    mock_res = MagicMock()
    mock_res.is_success = True
    mock_res.json.return_value = {"code": "0", "data": []}
    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.get = AsyncMock(return_value=mock_res)

    with patch("app.services.market.okx.httpx.AsyncClient", return_value=mock_client):
        with pytest.raises(ProviderError):
            asyncio.run(okx_quote("BTCUSDT"))


def test_okx_search_returns_symbol() -> None:
    hits = asyncio.run(okx_search("btc"))
    assert len(hits) == 1
    assert hits[0]["assetType"] == "crypto"
    assert "BTC" in hits[0]["symbol"]
