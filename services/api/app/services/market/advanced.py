"""Advanced market data with soft degrade (never hang)."""

from __future__ import annotations

import logging
from typing import Any

from app.services.market import longbridge
from app.services.market.book_empty import empty_reason

log = logging.getLogger(__name__)


async def get_depth(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
    levels: int = 10,
) -> dict[str, Any]:
    if asset_type == "crypto":
        return {
            "bids": [],
            "asks": [],
            "unavailable": True,
            "degraded": True,
            "reason": "empty_book",
        }
    try:
        book = await longbridge.lb_depth(store, symbol, asset_type, levels)
        return book
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        reason = empty_reason(msg)
        if reason == "upstream":
            log.warning("[depth] upstream connect")
        else:
            log.warning("[depth] %s", msg)
        return {
            "bids": [],
            "asks": [],
            "unavailable": True,
            "degraded": True,
            "reason": reason,
        }


async def get_trades(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
    count: int = 50,
) -> dict[str, Any]:
    if asset_type == "crypto":
        return {
            "trades": [],
            "unavailable": True,
            "degraded": True,
            "reason": "empty_book",
        }
    try:
        trades = await longbridge.lb_trades(store, symbol, asset_type, count)
        return {"trades": trades}
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        reason = empty_reason(msg)
        if reason == "upstream":
            log.warning("[trades] upstream connect")
        else:
            log.warning("[trades] %s", msg)
        return {
            "trades": [],
            "unavailable": True,
            "degraded": True,
            "reason": reason,
        }


async def get_capital(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if asset_type == "crypto":
        return {
            "unavailable": True,
            "degraded": True,
            "reason": "empty_book",
        }
    try:
        data = await longbridge.lb_capital(store, symbol, asset_type)
        return {**data, "source": "longbridge"}
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        reason = empty_reason(msg)
        if reason == "upstream":
            log.warning("[capital] upstream connect")
        else:
            log.warning("[capital] %s", msg)
        return {
            "unavailable": True,
            "degraded": True,
            "reason": reason,
        }


async def get_short(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
    count: int = 30,
) -> dict[str, Any]:
    if asset_type in {"crypto", "cn"}:
        return {
            "rows": [],
            "unavailable": True,
            "degraded": True,
            "reason": "empty_book",
        }

    errors: list[str] = []
    try:
        rows = await longbridge.lb_short(store, symbol, asset_type, count)
        return {"rows": rows[: min(60, count)], "source": "longbridge"}
    except Exception as exc:  # noqa: BLE001
        errors.append(f"longbridge: {exc}")

    try:
        from app.services.market.futu_short import fetch_futu_short

        rows = await fetch_futu_short(symbol, asset_type, count, store=store)
        return {"rows": rows[: min(60, count)], "source": "futu"}
    except Exception as exc:  # noqa: BLE001
        errors.append(f"futu: {exc}")

    joined = " | ".join(errors)
    reason = empty_reason(joined)
    if reason == "upstream":
        log.warning("[short] upstream connect")
    else:
        log.warning("[short] %s", joined)
    return {
        "rows": [],
        "unavailable": True,
        "degraded": True,
        "reason": reason,
    }


async def get_options(
    symbol: str,
    asset_type: str,
    *,
    expiry: str | None = None,
    spot: float = 0,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    _ = spot
    if asset_type not in {"stock", "hk"}:
        return {"unavailable": True, "degraded": True}

    from app.services.market.futu_http import futu_configured
    from app.services.market.futu_market import (
        futu_option_chain,
        futu_option_expiries,
        futu_option_stats,
    )

    if not futu_configured(store):
        return {
            "unavailable": True,
            "degraded": True,
            "detail": "Futu credentials not configured for option chain",
        }

    try:
        if not expiry:
            expiries = await futu_option_expiries(symbol, asset_type, store=store)
            stats = None
            try:
                stats = await futu_option_stats(symbol, asset_type, store=store)
            except Exception as exc:  # noqa: BLE001
                log.warning("[options] futu stats: %s", exc)
            return {"expiries": expiries, "stats": stats, "source": "futu"}
        return await futu_option_chain(symbol, asset_type, expiry, store=store)
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        log.warning("[options] futu failed: %s", msg)
        return {"unavailable": True, "degraded": True, "detail": f"futu: {msg}"}


async def get_warrants(
    symbol: str,
    asset_type: str,
    *,
    types: list[str] | None = None,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    _ = (symbol, types, store)
    if asset_type != "hk":
        return {"unavailable": True, "degraded": True}
    return {
        "unavailable": True,
        "degraded": True,
        "detail": "warrants soft-degraded on FastAPI",
    }
