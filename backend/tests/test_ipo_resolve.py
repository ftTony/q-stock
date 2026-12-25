from __future__ import annotations

import asyncio
from unittest.mock import AsyncMock, patch

from app.services.market.ipo import resolve_ipo


def test_resolve_ipo_non_hk_empty() -> None:
    out = asyncio.run(resolve_ipo("stock", status="listing", limit=4))
    assert out["items"] == []
    assert out["source"] is None


def test_resolve_ipo_prefers_longbridge() -> None:
    lb_items = [
        {
            "id": "listing:1",
            "symbol": "09988",
            "name": "Test Co",
            "date": "2024-01-01",
            "assetType": "hk",
            "linkable": False,
            "status": "listing",
        }
    ]
    with (
        patch(
            "app.services.market.ipo.get_longbridge_ipo_list",
            new_callable=AsyncMock,
            return_value=lb_items,
        ),
        patch(
            "app.services.market.ipo.get_futu_ipo_list",
            new_callable=AsyncMock,
        ) as futu_mock,
        patch(
            "app.services.market.ipo.list_equity_providers",
            return_value=["longbridge", "futu"],
        ),
    ):
        out = asyncio.run(resolve_ipo("hk", status="listing", limit=4))

    assert out["source"] == "longbridge"
    assert len(out["items"]) == 1
    assert out["items"][0]["symbol"] == "09988"
    assert out["status"] == "listing"
    futu_mock.assert_not_called()


def test_resolve_ipo_falls_back_to_futu() -> None:
    futu_items = [
        {
            "id": "futu:listing:HK.01234",
            "symbol": "01234",
            "name": "Futu IPO",
            "date": "2024-02-01",
            "assetType": "hk",
            "linkable": False,
            "status": "listing",
        }
    ]
    with (
        patch(
            "app.services.market.ipo.get_longbridge_ipo_list",
            new_callable=AsyncMock,
            return_value=[],
        ),
        patch(
            "app.services.market.ipo.get_futu_ipo_list",
            new_callable=AsyncMock,
            return_value=futu_items,
        ),
        patch(
            "app.services.market.ipo.list_equity_providers",
            return_value=["longbridge", "futu"],
        ),
    ):
        out = asyncio.run(resolve_ipo("hk", status="listing", limit=4))

    assert out["source"] == "futu"
    assert out["items"][0]["name"] == "Futu IPO"


def test_resolve_ipo_skips_finnhub() -> None:
    with (
        patch(
            "app.services.market.ipo.list_equity_providers",
            return_value=["finnhub"],
        ),
        patch(
            "app.services.market.ipo.get_longbridge_ipo_list",
            new_callable=AsyncMock,
        ) as lb,
        patch(
            "app.services.market.ipo.get_futu_ipo_list",
            new_callable=AsyncMock,
        ) as futu,
    ):
        out = asyncio.run(resolve_ipo("hk", status="listed", limit=4))

    assert out["items"] == []
    assert out.get("degraded") is True
    lb.assert_not_called()
    futu.assert_not_called()
