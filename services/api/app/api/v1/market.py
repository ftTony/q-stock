from __future__ import annotations

import logging
import time

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, get_optional_user
from app.core.db import get_db
from app.core.errors import AppError
from app.models.user import User
from app.services.market.analysis_calc import get_analysis_calc_enrich
from app.services.market.context import market_store_for_user
from app.services.market.corporate_events import get_corporate_events
from app.services.market.facade import get_candles, get_quote, get_quotes, search_symbols
from app.services.market.symbols import (
    POPULAR_CN,
    POPULAR_CRYPTO,
    POPULAR_HK,
    POPULAR_STOCKS,
)

router = APIRouter(dependencies=[Depends(enforce_rate_limit)])
log = logging.getLogger(__name__)


def _parse_asset(asset_type: str | None) -> str:
    if asset_type in {"stock", "hk", "crypto", "cn"}:
        return asset_type
    return "stock"


@router.get("/quotes")
async def quotes(
    symbol: str | None = None,
    symbols: str | None = None,
    assetType: str | None = None,
    popular: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    asset_type = _parse_asset(assetType)
    store = await market_store_for_user(db, user)
    if popular == "1":
        if asset_type == "crypto":
            items = [{"symbol": s, "assetType": "crypto"} for s in POPULAR_CRYPTO]
        elif asset_type == "hk":
            items = [{"symbol": s, "assetType": "hk"} for s in POPULAR_HK]
        elif asset_type == "cn":
            items = [{"symbol": s, "assetType": "cn"} for s in POPULAR_CN]
        else:
            items = [{"symbol": s, "assetType": "stock"} for s in POPULAR_STOCKS]
        return {"quotes": await get_quotes(items, store=store)}
    if symbols:
        parts = [s.strip() for s in symbols.split(",") if s.strip()][:48]
        if not parts:
            raise AppError("symbols required", code="VALIDATION_ERROR", status_code=400)
        items = [{"symbol": s, "assetType": asset_type} for s in parts]
        return {"quotes": await get_quotes(items, store=store)}
    if not symbol:
        raise AppError("symbol required", code="VALIDATION_ERROR", status_code=400)
    quote = await get_quote(symbol, asset_type, store=store)
    return {"quote": quote}


@router.get("/quotes/calc")
async def quotes_calc(
    assetType: str | None = None,
    symbols: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    asset_type = _parse_asset(assetType)
    if not symbols:
        raise AppError("symbols required", code="VALIDATION_ERROR", status_code=400)
    parts = [s.strip() for s in symbols.split(",") if s.strip()][:48]
    if not parts:
        raise AppError("symbols required", code="VALIDATION_ERROR", status_code=400)
    store = await market_store_for_user(db, user)
    try:
        rows = await get_analysis_calc_enrich(parts, asset_type, store=store)
        return {"rows": rows}
    except Exception as exc:  # noqa: BLE001
        message = str(exc) or "Failed to fetch calc indexes"
        no_creds = "not configured" in message.lower() or "no market data" in message.lower()
        raise AppError(
            message,
            code="NO_CREDENTIALS" if no_creds else "UPSTREAM",
            status_code=503 if no_creds else 502,
        ) from exc


@router.get("/candles")
async def candles(
    symbol: str = Query(...),
    assetType: str | None = None,
    resolution: str = "D",
    from_: int | None = Query(default=None, alias="from"),
    to: int | None = None,
    extended: bool = False,
    adjust: str = "forward",
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    asset_type = _parse_asset(assetType)
    store = await market_store_for_user(db, user)
    now = int(time.time())
    to_ts = to if to and to <= now else now
    # Default history windows mirror TS (weekend-spanning intraday lookback).
    from app.services.market.candle_integrity import default_intraday_from

    if from_ and from_ < to_ts:
        frm = from_
    elif resolution in {"T", "1", "5"}:
        frm = default_intraday_from(resolution, to_ts)
    elif resolution == "Y":
        frm = to_ts - 20 * 365 * 24 * 3600
    elif resolution in {"M", "Q"}:
        frm = to_ts - 10 * 365 * 24 * 3600
    elif resolution == "W":
        frm = to_ts - 5 * 365 * 24 * 3600
    else:
        frm = to_ts - int(0.75 * 365 * 24 * 3600)
    return await get_candles(
        symbol,
        asset_type,
        resolution=resolution,
        frm=frm,
        to=to_ts,
        extended_hours=extended,
        adjust=adjust,
        store=store,
    )


@router.get("/corporate-events")
async def corporate_events(
    symbol: str = Query(...),
    assetType: str | None = None,
    locale: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    """Corporate actions (splits / reverse splits / ex-dividend) for chart markers.

    Decorative — always returns 200 with an (possibly empty) events list.
    """
    asset_type = _parse_asset(assetType)
    try:
        store = await market_store_for_user(db, user)
        now = int(time.time())
        frm = now - 40 * 365 * 24 * 3600  # full history (markers capped in UI)
        events = await get_corporate_events(
            symbol,
            asset_type,
            frm,
            now,
            locale=locale or "en",
            store=store,
        )
        return {"events": events}
    except Exception as exc:  # noqa: BLE001
        log.warning("[corporate-events] failed: %s", exc)
        return {"events": []}


@router.get("/search")
async def search(
    q: str = "",
    assetType: str | None = None,
    locale: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    asset_type = _parse_asset(assetType)
    store = await market_store_for_user(db, user)
    results = await search_symbols(q, asset_type, locale=locale, store=store)
    return {"results": results}
