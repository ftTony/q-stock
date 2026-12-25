"""Candle cache key coarsening + in-process singleflight."""

from __future__ import annotations

import asyncio
from typing import Any, Awaitable, Callable, TypeVar

T = TypeVar("T")

# Resolution → bucket seconds for frm/to in cache keys (v3).
_DAY = 86_400
_MIN5 = 300


def coarse_candle_bounds(resolution: str, frm: int, to: int) -> tuple[int, int]:
    """Bucket window bounds so near-identical default windows share a key."""
    res = (resolution or "D").upper()
    if res in {"D", "W", "M", "Q", "Y"}:
        bucket = _DAY
    elif res in {"T", "1", "5"}:
        bucket = _MIN5
    else:
        bucket = _DAY
    c_frm = (int(frm) // bucket) * bucket
    c_to = (int(to) // bucket) * bucket
    if c_to < c_frm:
        c_to = c_frm
    return c_frm, c_to


def candle_cache_key(
    asset_type: str,
    sym: str,
    resolution: str,
    session: str,
    adjust: str,
    frm: int,
    to: int,
) -> str:
    c_frm, c_to = coarse_candle_bounds(resolution, frm, to)
    return (
        f"mkt:cndl:v3:{asset_type}:{sym}:{resolution}:{session}:{adjust}:{c_frm}:{c_to}"
    )


_inflight: dict[str, asyncio.Future[Any]] = {}


async def singleflight(key: str, factory: Callable[[], Awaitable[T]]) -> T:
    """Coalesce concurrent work for the same key within this process."""
    existing = _inflight.get(key)
    if existing is not None:
        return await existing

    loop = asyncio.get_running_loop()
    fut: asyncio.Future[Any] = loop.create_future()
    _inflight[key] = fut
    try:
        result = await factory()
        if not fut.done():
            fut.set_result(result)
        return result
    except BaseException as exc:
        if not fut.done():
            fut.set_exception(exc)
        raise
    finally:
        if _inflight.get(key) is fut:
            _inflight.pop(key, None)
