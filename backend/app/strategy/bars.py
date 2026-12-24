"""Load daily bars for strategy replay (capped for small host)."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from app.services.market.facade import get_candles

REPLAY_MAX_BARS = 800
REPLAY_MIN_BARS = 30


async def load_replay_bars(
    *,
    symbol: str,
    asset_type: str,
    range_from: datetime,
    range_to: datetime,
    max_bars: int = REPLAY_MAX_BARS,
    store: dict[str, Any] | None = None,
    adjust: str = "forward",
) -> list[dict[str, Any]]:
    frm = int(range_from.timestamp())
    to = int(range_to.timestamp())
    payload = await get_candles(
        symbol,
        asset_type,
        resolution="D",
        frm=frm,
        to=to,
        adjust=adjust,
        store=store,
    )
    raw = payload.get("bars") or payload.get("candles") or []
    mapped: list[dict[str, Any]] = []
    for c in raw:
        t = c.get("t") if "t" in c else c.get("time")
        if t is None:
            continue
        t_num = int(t)
        if t_num < 1_000_000_000_000:
            t_num *= 1000
        mapped.append(
            {
                "t": t_num,
                "o": float(c.get("o", c.get("open", 0))),
                "h": float(c.get("h", c.get("high", 0))),
                "l": float(c.get("l", c.get("low", 0))),
                "c": float(c.get("c", c.get("close", 0))),
                "v": float(c.get("v", c.get("volume", 0)) or 0),
            }
        )
    sliced = mapped[-max_bars:]
    if len(sliced) < REPLAY_MIN_BARS:
        raise ValueError("Not enough daily bars for replay (need ≥30)")
    return sliced


def downsample_equity(points: list[Any], max_points: int = 120) -> list[Any]:
    if len(points) <= max_points:
        return points
    out: list[Any] = []
    step = (len(points) - 1) / (max_points - 1)
    for i in range(max_points):
        out.append(points[round(i * step)])
    return out
