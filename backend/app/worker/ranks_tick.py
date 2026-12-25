"""Precompute equity rank boards into Redis for request-path hits."""

from __future__ import annotations

import logging

from app.services.market.futu_http import futu_configured
from app.services.market.futu_rank import get_futu_rank_boards
from app.services.market.rank_board_cache import write_ranks_board_sizes

log = logging.getLogger(__name__)

_EQUITY = ("stock", "hk", "cn")
# Fetch once at max precompute size; write_ranks_board_sizes slices.
_FETCH_N = 50


async def tick_ranks(*, store: dict | None = None) -> None:
    if not futu_configured(store):
        log.debug("[ranks] skip precompute: futu not configured")
        return

    for asset in _EQUITY:
        try:
            boards = await get_futu_rank_boards(
                asset, _FETCH_N, _FETCH_N, store=store
            )
            await write_ranks_board_sizes(
                asset, boards, source="futu", degraded=False
            )
            log.info(
                "[ranks] precomputed %s hot=%s gainers=%s losers=%s",
                asset,
                len(boards.get("hot") or []),
                len(boards.get("gainers") or []),
                len(boards.get("losers") or []),
            )
        except Exception as exc:  # noqa: BLE001
            # Keep prior Redis keys; request path may still serve stale.
            log.warning("[ranks] precompute %s failed: %s", asset, exc)
