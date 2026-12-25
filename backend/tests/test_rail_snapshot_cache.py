from __future__ import annotations

import asyncio
import json

import pytest

from app.services.market import rail_snapshot_cache as rsc


def test_rail_snapshot_key() -> None:
    assert (
        rsc.rail_snapshot_key("depth", "stock", "aapl")
        == "mkt:rail:depth:v1:stock:AAPL"
    )


def test_write_read_depth_trades_capital(monkeypatch: pytest.MonkeyPatch) -> None:
    store: dict[str, str] = {}

    async def fake_get(key: str) -> str | None:
        return store.get(key)

    async def fake_set(key: str, value: str, ttl: int) -> None:
        assert ttl == rsc.RAIL_SNAPSHOT_TTL_SEC
        store[key] = value

    monkeypatch.setattr(rsc, "cache_get", fake_get)
    monkeypatch.setattr(rsc, "cache_set", fake_set)

    async def run() -> None:
        await rsc.write_depth_snapshot(
            "stock",
            "AAPL",
            {"bids": [{"price": 1, "volume": 10}], "asks": []},
            source="futu",
        )
        depth = await rsc.read_depth_snapshot("stock", "AAPL")
        assert depth is not None
        assert depth["source"] == "cache-stale"
        assert depth["degraded"] is True
        assert depth["bids"][0]["price"] == 1
        assert isinstance(depth["asOf"], int)

        await rsc.write_trades_snapshot(
            "stock",
            "AAPL",
            [{"time": 1, "price": 2.0, "volume": 3, "direction": "up"}],
            source="futu",
        )
        trades = await rsc.read_trades_snapshot("stock", "AAPL", count=10)
        assert trades is not None
        assert len(trades["trades"]) == 1
        assert trades["source"] == "cache-stale"

        await rsc.write_capital_snapshot(
            "stock",
            "AAPL",
            {
                "timestamp": 100,
                "inflow": {"large": 1, "medium": 2, "small": 3},
                "outflow": {"large": 0, "medium": 0, "small": 1},
            },
            source="longbridge",
        )
        cap = await rsc.read_capital_snapshot("stock", "AAPL")
        assert cap is not None
        assert cap["inflow"]["large"] == 1
        assert cap["source"] == "cache-stale"

        # empty writes ignored
        await rsc.write_depth_snapshot("stock", "MSFT", {"bids": [], "asks": []})
        assert "mkt:rail:depth:v1:stock:MSFT" not in store

    asyncio.run(run())


def test_read_miss(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_get(_key: str) -> str | None:
        return None

    monkeypatch.setattr(rsc, "cache_get", fake_get)
    assert asyncio.run(rsc.read_depth_snapshot("stock", "ZZZ")) is None


def test_read_bad_json(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_get(_key: str) -> str | None:
        return "not-json"

    monkeypatch.setattr(rsc, "cache_get", fake_get)
    assert asyncio.run(rsc.read_trades_snapshot("hk", "700")) is None


def test_advanced_snapshot_only_and_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.market import advanced as adv

    store: dict[str, str] = {}

    async def fake_get(key: str) -> str | None:
        return store.get(key)

    async def fake_set(key: str, value: str, ttl: int) -> None:
        store[key] = value

    monkeypatch.setattr(rsc, "cache_get", fake_get)
    monkeypatch.setattr(rsc, "cache_set", fake_set)

    async def boom(*_a, **_k):
        raise RuntimeError("Connect timeout")

    monkeypatch.setattr(adv.longbridge, "lb_depth", boom)
    monkeypatch.setattr(adv.longbridge, "lb_trades", boom)
    monkeypatch.setattr(adv.longbridge, "lb_capital", boom)
    monkeypatch.setattr(adv, "futu_depth", boom)
    monkeypatch.setattr(adv, "futu_trades", boom)
    monkeypatch.setattr(adv, "futu_capital", boom)

    async def run() -> None:
        body = {
            "book": {"bids": [{"price": 10, "volume": 1}], "asks": []},
            "ts": 1_700_000_000.0,
            "source": "futu",
        }
        store["mkt:rail:depth:v1:stock:AAPL"] = json.dumps(body)
        store["mkt:rail:trades:v1:stock:AAPL"] = json.dumps(
            {
                "trades": [{"time": 1, "price": 10, "volume": 1, "direction": "up"}],
                "ts": 1_700_000_000.0,
            }
        )
        store["mkt:rail:capital:v1:stock:AAPL"] = json.dumps(
            {
                "timestamp": 1,
                "inflow": {"large": 1, "medium": 0, "small": 0},
                "outflow": {"large": 0, "medium": 0, "small": 0},
                "ts": 1_700_000_000.0,
            }
        )

        only = await adv.get_depth("AAPL", "stock", snapshot_only=True)
        assert only["source"] == "cache-stale"
        assert only["bids"][0]["price"] == 10

        miss = await adv.get_depth("NONE", "stock", snapshot_only=True)
        assert miss.get("unavailable") is True

        fb = await adv.get_depth("AAPL", "stock", snapshot_only=False)
        assert fb["source"] == "cache-stale"

        tr = await adv.get_trades("AAPL", "stock", snapshot_only=True)
        assert tr["source"] == "cache-stale"
        assert len(tr["trades"]) == 1

        cap = await adv.get_capital("AAPL", "stock", snapshot_only=True)
        assert cap["source"] == "cache-stale"
        assert cap["inflow"]["large"] == 1

    asyncio.run(run())


def test_advanced_snapshot_seeds_from_futu(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.market import advanced as adv

    store: dict[str, str] = {}

    async def fake_get(key: str) -> str | None:
        return store.get(key)

    async def fake_set(key: str, value: str, ttl: int) -> None:
        store[key] = value

    monkeypatch.setattr(rsc, "cache_get", fake_get)
    monkeypatch.setattr(rsc, "cache_set", fake_set)

    async def futu_book(*_a, **_k):
        return {
            "bids": [{"price": 1.5, "volume": 2}],
            "asks": [{"price": 1.6, "volume": 3}],
            "source": "futu",
        }

    async def futu_ticks(*_a, **_k):
        return [{"time": 100, "price": 1.5, "volume": 1, "direction": "up"}]

    async def futu_cap(*_a, **_k):
        return {
            "timestamp": 100,
            "inflow": {"large": 9, "medium": 0, "small": 0},
            "outflow": {"large": 1, "medium": 0, "small": 0},
            "source": "futu",
        }

    monkeypatch.setattr(adv, "futu_depth", futu_book)
    monkeypatch.setattr(adv, "futu_trades", futu_ticks)
    monkeypatch.setattr(adv, "futu_capital", futu_cap)

    async def run() -> None:
        d = await adv.get_depth("AAPL", "stock", snapshot_only=True)
        assert d["source"] == "cache-stale"
        assert d["bids"][0]["price"] == 1.5
        t = await adv.get_trades("AAPL", "stock", snapshot_only=True)
        assert t["source"] == "cache-stale"
        assert t["trades"][0]["price"] == 1.5
        c = await adv.get_capital("AAPL", "stock", snapshot_only=True)
        assert c["source"] == "cache-stale"
        assert c["inflow"]["large"] == 9

    asyncio.run(run())
