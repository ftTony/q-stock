from __future__ import annotations

import asyncio
import json
import time

import pytest

from app.services.market import rank_board_cache as rbc


def test_ranks_board_cache_key() -> None:
    assert rbc.ranks_board_cache_key("stock", 7, 7) == "mkt:ranks:board:v1:stock:7:7"


def test_classify_cache_age() -> None:
    now = 1_000_000.0
    assert rbc.classify_cache_age(now - 10, now=now) == "fresh"
    assert rbc.classify_cache_age(now - rbc.RANKS_BOARD_FRESH_SEC - 1, now=now) == "stale"
    assert (
        rbc.classify_cache_age(now - rbc.RANKS_BOARD_STALE_SEC - 1, now=now) == "miss"
    )


def test_write_read_fresh_then_stale(monkeypatch: pytest.MonkeyPatch) -> None:
    store: dict[str, str] = {}

    async def fake_get(key: str) -> str | None:
        return store.get(key)

    async def fake_set(key: str, value: str, ttl: int) -> None:
        assert ttl == rbc.RANKS_BOARD_STALE_SEC
        store[key] = value

    monkeypatch.setattr(rbc, "cache_get", fake_get)
    monkeypatch.setattr(rbc, "cache_set", fake_set)

    boards = {
        "hot": [{"symbol": "AAPL"}],
        "gainers": [{"symbol": "MSFT"}],
        "losers": [{"symbol": "XYZ"}],
    }

    async def run() -> None:
        await rbc.write_ranks_board_sizes("stock", boards, source="futu")
        hit, age = await rbc.read_ranks_board_cache("stock", 7, 7)
        assert age == "fresh"
        assert hit is not None
        assert hit["boards"]["hot"][0]["symbol"] == "AAPL"
        assert hit["source"] == "futu"
        assert hit["degraded"] is False

        key = rbc.ranks_board_cache_key("stock", 7, 7)
        payload = json.loads(store[key])
        payload["ts"] = time.time() - (rbc.RANKS_BOARD_FRESH_SEC + 5)
        store[key] = json.dumps(payload)

        hit2, age2 = await rbc.read_ranks_board_cache("stock", 7, 7)
        assert age2 == "stale"
        assert hit2 is not None
        assert hit2["boards"]["gainers"][0]["symbol"] == "MSFT"

    asyncio.run(run())


def test_read_miss_on_bad_payload(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_get(_key: str) -> str | None:
        return "not-json"

    monkeypatch.setattr(rbc, "cache_get", fake_get)

    data, age = asyncio.run(rbc.read_ranks_board_cache("hk", 15, 15))
    assert data is None
    assert age == "miss"
