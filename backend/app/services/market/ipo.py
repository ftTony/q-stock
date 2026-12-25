"""HK IPO list resolve (parity with frontend src/lib/market/ipo.ts)."""

from __future__ import annotations

import logging
from typing import Any

from app.services.market.futu_ipo import get_futu_ipo_list
from app.services.market.longbridge_ipo import get_longbridge_ipo_list, parse_ipo_status
from app.services.market.router import list_equity_providers

log = logging.getLogger(__name__)


async def resolve_ipo(
    asset_type: str,
    status: str | None = None,
    limit: int = 4,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """HK IPO: equity vendor order (longbridge → futu); skip finnhub."""
    n = min(20, max(4, limit))
    stage = parse_ipo_status(status)
    if asset_type != "hk":
        return {"items": [], "source": None, "status": stage, "limit": n}

    for pid in list_equity_providers(store):
        if pid == "finnhub":
            continue
        try:
            if pid == "longbridge":
                items = await get_longbridge_ipo_list(stage, n, store=store)
                if items:
                    return {
                        "items": items,
                        "source": "longbridge",
                        "status": stage,
                        "limit": n,
                    }
                continue
            if pid == "futu":
                items = await get_futu_ipo_list(stage, n, store=store)
                return {
                    "items": items,
                    "source": "futu" if items else None,
                    "status": stage,
                    "limit": n,
                    "degraded": len(items) == 0,
                }
        except Exception as exc:  # noqa: BLE001
            log.warning("[ipo] %s failed: %s", pid, exc)

    return {
        "items": [],
        "source": None,
        "status": stage,
        "limit": n,
        "degraded": True,
    }
