"""Advanced market data with soft degrade (never hang)."""

from __future__ import annotations

import logging
import time
from typing import Any

from app.services.market import longbridge
from app.services.market.book_empty import empty_reason
from app.services.market import rail_snapshot_cache as rail_snap
from app.services.market.futu_rail import futu_capital, futu_depth, futu_trades

log = logging.getLogger(__name__)


def _empty_depth(reason: str) -> dict[str, Any]:
    return {
        "bids": [],
        "asks": [],
        "unavailable": True,
        "degraded": True,
        "reason": reason,
    }


def _empty_trades(reason: str) -> dict[str, Any]:
    return {
        "trades": [],
        "unavailable": True,
        "degraded": True,
        "reason": reason,
    }


def _empty_capital(reason: str) -> dict[str, Any]:
    return {
        "unavailable": True,
        "degraded": True,
        "reason": reason,
    }


def _book_usable(book: dict[str, Any]) -> bool:
    if book.get("unavailable"):
        return False
    return bool(book.get("bids") or book.get("asks"))


async def _stale_depth(asset_type: str, symbol: str) -> dict[str, Any] | None:
    return await rail_snap.read_depth_snapshot(asset_type, symbol)


async def _stale_trades(
    asset_type: str, symbol: str, *, count: int
) -> dict[str, Any] | None:
    return await rail_snap.read_trades_snapshot(asset_type, symbol, count=count)


async def _stale_capital(asset_type: str, symbol: str) -> dict[str, Any] | None:
    return await rail_snap.read_capital_snapshot(asset_type, symbol)


async def _live_depth(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None,
    levels: int,
) -> dict[str, Any]:
    errors: list[str] = []
    try:
        book = await longbridge.lb_depth(store, symbol, asset_type, levels)
        if _book_usable(book):
            out = {**book, "source": book.get("source") or "longbridge"}
            await rail_snap.write_depth_snapshot(
                asset_type, symbol, out, source="longbridge"
            )
            return out
        errors.append("longbridge: empty book")
    except Exception as exc:  # noqa: BLE001
        errors.append(f"longbridge: {exc}")

    try:
        book = await futu_depth(
            symbol, asset_type, levels=levels, store=store
        )
        if _book_usable(book):
            await rail_snap.write_depth_snapshot(
                asset_type, symbol, book, source="futu"
            )
            return book
        errors.append("futu: empty book")
    except Exception as exc:  # noqa: BLE001
        errors.append(f"futu: {exc}")

    raise RuntimeError(" | ".join(errors) or "No depth")


async def _live_trades(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None,
    count: int,
) -> list[dict[str, Any]]:
    errors: list[str] = []
    try:
        trades = await longbridge.lb_trades(store, symbol, asset_type, count)
        if trades:
            await rail_snap.write_trades_snapshot(
                asset_type, symbol, trades, source="longbridge"
            )
            return trades
        errors.append("longbridge: empty trades")
    except Exception as exc:  # noqa: BLE001
        errors.append(f"longbridge: {exc}")

    try:
        trades = await futu_trades(
            symbol, asset_type, count=count, store=store
        )
        if trades:
            await rail_snap.write_trades_snapshot(
                asset_type, symbol, trades, source="futu"
            )
            return trades
        errors.append("futu: empty trades")
    except Exception as exc:  # noqa: BLE001
        errors.append(f"futu: {exc}")

    raise RuntimeError(" | ".join(errors) or "No trades")


async def _live_capital(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None,
) -> dict[str, Any]:
    errors: list[str] = []
    try:
        data = await longbridge.lb_capital(store, symbol, asset_type)
        out = {**data, "source": "longbridge"}
        await rail_snap.write_capital_snapshot(
            asset_type, symbol, out, source="longbridge"
        )
        return out
    except Exception as exc:  # noqa: BLE001
        errors.append(f"longbridge: {exc}")

    try:
        data = await futu_capital(symbol, asset_type, store=store)
        await rail_snap.write_capital_snapshot(
            asset_type, symbol, data, source="futu"
        )
        return data
    except Exception as exc:  # noqa: BLE001
        errors.append(f"futu: {exc}")

    raise RuntimeError(" | ".join(errors) or "No capital data")


async def get_depth(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
    levels: int = 10,
    snapshot_only: bool = False,
) -> dict[str, Any]:
    if asset_type == "crypto":
        return _empty_depth("empty_book")

    if snapshot_only:
        hit = await _stale_depth(asset_type, symbol)
        if hit:
            return hit
        # Cold start: seed from Futu (skip Longbridge DNS hang off-hours).
        try:
            book = await futu_depth(
                symbol, asset_type, levels=levels, store=store
            )
            if _book_usable(book):
                await rail_snap.write_depth_snapshot(
                    asset_type, symbol, book, source="futu"
                )
                stale = await _stale_depth(asset_type, symbol)
                return stale if stale else {
                    **book,
                    "source": "cache-stale",
                    "degraded": True,
                    "asOf": int(time.time()),
                }
        except Exception as exc:  # noqa: BLE001
            log.warning("[depth] snapshot seed: %s", exc)
        return _empty_depth("empty_book")

    try:
        return await _live_depth(
            symbol, asset_type, store=store, levels=levels
        )
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        reason = empty_reason(msg)
        if reason == "upstream":
            log.warning("[depth] upstream connect")
        else:
            log.warning("[depth] %s", msg)
        hit = await _stale_depth(asset_type, symbol)
        if hit:
            return hit
        return _empty_depth(reason)


async def get_trades(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
    count: int = 50,
    snapshot_only: bool = False,
) -> dict[str, Any]:
    if asset_type == "crypto":
        return _empty_trades("empty_book")

    if snapshot_only:
        hit = await _stale_trades(asset_type, symbol, count=count)
        if hit:
            return hit
        try:
            trades = await futu_trades(
                symbol, asset_type, count=count, store=store
            )
            if trades:
                await rail_snap.write_trades_snapshot(
                    asset_type, symbol, trades, source="futu"
                )
                stale = await _stale_trades(asset_type, symbol, count=count)
                if stale:
                    return stale
                return {
                    "trades": trades,
                    "source": "cache-stale",
                    "degraded": True,
                    "asOf": int(time.time()),
                }
        except Exception as exc:  # noqa: BLE001
            log.warning("[trades] snapshot seed: %s", exc)
        return _empty_trades("empty_book")

    try:
        trades = await _live_trades(
            symbol, asset_type, store=store, count=count
        )
        return {"trades": trades, "source": "live"}
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        reason = empty_reason(msg)
        if reason == "upstream":
            log.warning("[trades] upstream connect")
        else:
            log.warning("[trades] %s", msg)
        hit = await _stale_trades(asset_type, symbol, count=count)
        if hit:
            return hit
        return _empty_trades(reason)


async def get_capital(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
    snapshot_only: bool = False,
) -> dict[str, Any]:
    if asset_type == "crypto":
        return _empty_capital("empty_book")

    if snapshot_only:
        hit = await _stale_capital(asset_type, symbol)
        if hit:
            return hit
        try:
            data = await futu_capital(symbol, asset_type, store=store)
            await rail_snap.write_capital_snapshot(
                asset_type, symbol, data, source="futu"
            )
            stale = await _stale_capital(asset_type, symbol)
            return stale if stale else {
                **data,
                "source": "cache-stale",
                "degraded": True,
                "asOf": int(time.time()),
            }
        except Exception as exc:  # noqa: BLE001
            log.warning("[capital] snapshot seed: %s", exc)
        return _empty_capital("empty_book")

    try:
        return await _live_capital(symbol, asset_type, store=store)
    except Exception as exc:  # noqa: BLE001
        msg = str(exc)
        reason = empty_reason(msg)
        if reason == "upstream":
            log.warning("[capital] upstream connect")
        else:
            log.warning("[capital] %s", msg)
        hit = await _stale_capital(asset_type, symbol)
        if hit:
            return hit
        return _empty_capital(reason)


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
