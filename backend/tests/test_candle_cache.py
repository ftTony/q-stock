from __future__ import annotations

import asyncio

import pytest

from app.services.market.candle_cache import (
    candle_cache_key,
    coarse_candle_bounds,
    singleflight,
)


def test_coarse_daily_aligns_to_utc_day() -> None:
    frm = 1_704_196_800 + 43_200
    to = frm + 45
    c_frm, c_to = coarse_candle_bounds("D", frm, to)
    assert c_frm == (frm // 86_400) * 86_400
    assert c_to == (to // 86_400) * 86_400
    assert coarse_candle_bounds("D", frm, to) == coarse_candle_bounds(
        "D", frm + 10, to + 20
    )


def test_coarse_minute_five_min_bucket() -> None:
    base = 1_704_196_800
    a = coarse_candle_bounds("1", base + 10, base + 100)
    b = coarse_candle_bounds("1", base + 50, base + 120)
    assert a == b
    assert a[0] % 300 == 0


def test_candle_cache_key_is_v3() -> None:
    key = candle_cache_key("stock", "AAPL", "D", "regular", "forward", 100, 200)
    assert key.startswith("mkt:cndl:v3:stock:AAPL:D:regular:forward:")


def test_singleflight_coalesces_concurrent() -> None:
    calls = 0

    async def factory() -> dict:
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.05)
        return {"ok": True, "n": calls}

    async def run() -> None:
        results = await asyncio.gather(
            singleflight("k1", factory),
            singleflight("k1", factory),
            singleflight("k1", factory),
        )
        assert calls == 1
        assert all(r["ok"] for r in results)
        assert all(r["n"] == 1 for r in results)

    asyncio.run(run())


def test_singleflight_releases_on_failure() -> None:
    calls = 0

    async def boom() -> dict:
        nonlocal calls
        calls += 1
        raise RuntimeError("upstream")

    async def ok() -> dict:
        nonlocal calls
        calls += 1
        return {"ok": True}

    async def run() -> None:
        with pytest.raises(RuntimeError):
            await singleflight("k-fail", boom)
        out = await singleflight("k-fail", ok)
        assert out["ok"] is True
        assert calls == 2

    asyncio.run(run())
