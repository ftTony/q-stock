"""Worker-precomputed equity rank boards (Redis / memory) with stale reads."""

from __future__ import annotations

import json
import logging
import time
from typing import Any, Literal

from app.core.redis_client import cache_get, cache_set

log = logging.getLogger(__name__)

# Redis TTL = stale window so keys survive past "fresh".
RANKS_BOARD_FRESH_SEC = 90
RANKS_BOARD_STALE_SEC = 900

CacheAge = Literal["fresh", "stale", "miss"]

# Common board sizes written by Worker (request keys must match).
PRECOMPUTE_SIZES: tuple[tuple[int, int], ...] = (
    (7, 7),
    (15, 15),
    (50, 50),
)


def ranks_board_cache_key(asset_type: str, hot_n: int, n: int) -> str:
    return f"mkt:ranks:board:v1:{asset_type}:{hot_n}:{n}"


def _slice_boards(
    boards: dict[str, list],
    n: int,
    hot_n: int,
) -> dict[str, list]:
    return {
        "hot": list(boards.get("hot") or [])[:hot_n],
        "gainers": list(boards.get("gainers") or [])[:n],
        "losers": list(boards.get("losers") or [])[:n],
    }


def build_ranks_payload(
    boards: dict[str, list],
    *,
    source: str | None,
    degraded: bool,
    ts: float | None = None,
) -> dict[str, Any]:
    return {
        "boards": boards,
        "source": source,
        "degraded": degraded,
        "ts": float(ts if ts is not None else time.time()),
    }


async def write_ranks_board_cache(
    asset_type: str,
    hot_n: int,
    n: int,
    payload: dict[str, Any],
) -> None:
    key = ranks_board_cache_key(asset_type, hot_n, n)
    body = dict(payload)
    body.setdefault("ts", time.time())
    await cache_set(key, json.dumps(body, ensure_ascii=False), RANKS_BOARD_STALE_SEC)


async def write_ranks_board_sizes(
    asset_type: str,
    boards: dict[str, list],
    *,
    source: str = "futu",
    degraded: bool = False,
) -> None:
    """Write sliced payloads for common (n, hot_n) sizes from one fetch."""
    ts = time.time()
    for n, hot_n in PRECOMPUTE_SIZES:
        payload = build_ranks_payload(
            _slice_boards(boards, n, hot_n),
            source=source,
            degraded=degraded,
            ts=ts,
        )
        await write_ranks_board_cache(asset_type, hot_n, n, payload)


def classify_cache_age(ts: float, *, now: float | None = None) -> CacheAge:
    age = (now if now is not None else time.time()) - ts
    if age < 0:
        age = 0
    if age <= RANKS_BOARD_FRESH_SEC:
        return "fresh"
    if age <= RANKS_BOARD_STALE_SEC:
        return "stale"
    return "miss"


async def read_ranks_board_cache(
    asset_type: str,
    hot_n: int,
    n: int,
) -> tuple[dict[str, Any] | None, CacheAge]:
    key = ranks_board_cache_key(asset_type, hot_n, n)
    raw = await cache_get(key)
    if not raw:
        return None, "miss"
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return None, "miss"
    if not isinstance(data, dict) or not isinstance(data.get("boards"), dict):
        return None, "miss"
    try:
        ts = float(data.get("ts") or 0)
    except (TypeError, ValueError):
        return None, "miss"
    age = classify_cache_age(ts)
    if age == "miss":
        return None, "miss"
    return data, age
