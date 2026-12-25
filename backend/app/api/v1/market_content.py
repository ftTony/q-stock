"""Content / board routes: ranks, indices, news, company, etc."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, get_optional_user
from app.core.db import get_db
from app.core.errors import AppError
from app.models.user import User
from app.services.market import content as content_svc
from app.services.market.context import market_store_for_user
from app.services.market.futu_industry_stocks import (
    get_futu_industry_stocks_page,
    looks_like_futu_plate_code,
)
from app.services.market.industry import resolve_industry_heatmap

router = APIRouter(dependencies=[Depends(enforce_rate_limit)])


def _parse_asset(asset_type: str | None) -> str:
    if asset_type in {"stock", "hk", "crypto", "cn"}:
        return asset_type
    return "stock"


@router.get("/ranks")
async def ranks(
    assetType: str | None = None,
    board: str | None = None,
    limit: int = Query(default=15, ge=5, le=50),
    hotLimit: int | None = Query(default=None, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    """Rank boards. `hotLimit` may exceed `limit` so markets can lengthen hot only."""
    asset_type = _parse_asset(assetType)
    store = await market_store_for_user(db, user)
    hot_limit = hotLimit if hotLimit is not None else limit
    if hot_limit < limit:
        hot_limit = limit
    data = await content_svc.resolve_ranks(
        asset_type, limit, hot_limit=hot_limit, store=store
    )
    boards = data.get("boards") or {"hot": [], "gainers": [], "losers": []}
    if board in {"hot", "gainers", "losers"}:
        return {
            "quotes": boards.get(board) or [],
            "board": board,
            "source": data.get("source"),
            "degraded": data.get("degraded"),
        }
    return data


@router.get("/industry-ranks")
async def industry_ranks(
    assetType: str | None = None,
    limit: int = Query(default=40, ge=10, le=60),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    store = await market_store_for_user(db, user)
    return await content_svc.resolve_industry_ranks(
        _parse_asset(assetType), limit, store=store
    )


@router.get("/industries/stocks")
async def industry_stocks(
    industryId: str | None = None,
    assetType: str | None = None,
    nextKey: str = "",
    loaded: int = Query(default=0, ge=0, le=500),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    """Paginated industry members for the analysis table."""
    industry_id = (industryId or "").strip()
    asset_type = _parse_asset(assetType)
    if not industry_id:
        raise AppError("industryId required", code="VALIDATION_ERROR", status_code=400)
    if asset_type not in {"stock", "hk", "cn"}:
        raise AppError("unsupported market", code="VALIDATION_ERROR", status_code=400)

    store = await market_store_for_user(db, user)
    try:
        if looks_like_futu_plate_code(industry_id):
            return await get_futu_industry_stocks_page(
                industry_id,
                asset_type,
                nextKey or "",
                loaded,
                store=store,
            )
        # Longbridge chart embed: one-shot page (no cursor).
        if nextKey or loaded > 0:
            return {
                "stocks": [],
                "nextKey": None,
                "hasMore": False,
                "total": loaded,
                "source": "seed",
            }
        heatmap = await resolve_industry_heatmap(asset_type, 40, store=store)
        cell = next(
            (
                i
                for i in (heatmap.get("industries") or [])
                if i.get("id") == industry_id
            ),
            None,
        )
        stocks = (cell or {}).get("stocks") or []
        return {
            "stocks": stocks,
            "nextKey": None,
            "hasMore": False,
            "total": len(stocks),
            "source": "seed",
        }
    except AppError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise AppError(
            str(exc) or "Failed",
            code="UPSTREAM",
            status_code=502,
        ) from exc


@router.get("/indices")
async def indices(
    assetType: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    store = await market_store_for_user(db, user)
    return await content_svc.resolve_indices(_parse_asset(assetType), store=store)


@router.get("/indices/constituents")
async def indices_constituents(
    symbol: str = Query(...),
    assetType: str | None = None,
    nextKey: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    """Index constituents page (Futu plate/screen + snapshot). Soft-empty on failure."""
    from app.services.market.futu_constituents import (
        get_futu_constituents_page,
        peek_cached_constituents_page,
    )

    asset_type = _parse_asset(assetType)
    sym = (symbol or "").strip()
    if not sym:
        raise AppError("Missing symbol", code="VALIDATION_ERROR", status_code=400)
    store = await market_store_for_user(db, user)
    try:
        page = await get_futu_constituents_page(
            sym, asset_type, nextKey, store=store
        )
        return page
    except Exception as exc:  # noqa: BLE001
        if not (nextKey or "").strip():
            stale = await peek_cached_constituents_page(sym, asset_type)
            if stale and stale.get("constituents"):
                return {**stale, "degraded": True, "error": str(exc)}
        return {
            "constituents": [],
            "total": 0,
            "nextKey": None,
            "hasMore": False,
            "source": "futu",
            "degraded": True,
            "error": str(exc),
        }


@router.get("/ipo")
async def ipo(
    assetType: str | None = None,
    status: str | None = None,
    limit: int = Query(default=4, ge=4, le=20),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    store = await market_store_for_user(db, user)
    return await content_svc.resolve_ipo(
        _parse_asset(assetType),
        status=status,
        limit=limit,
        store=store,
    )


@router.get("/earnings")
async def earnings(
    symbol: str = Query(...),
    assetType: str | None = None,
    scope: str | None = None,
    _user: User | None = Depends(get_optional_user),
) -> dict:
    return await content_svc.resolve_earnings(
        symbol, _parse_asset(assetType), scope=scope
    )


@router.get("/company")
async def company(
    symbol: str = Query(...),
    assetType: str | None = None,
    locale: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    store = await market_store_for_user(db, user)
    return await content_svc.resolve_company(
        symbol, _parse_asset(assetType), locale=locale, store=store
    )


@router.get("/news")
async def news(
    symbol: str | None = None,
    assetType: str | None = None,
    locale: str | None = None,
    limit: int = Query(default=40, ge=1, le=60),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    store = await market_store_for_user(db, user)
    return await content_svc.resolve_news(
        symbol, _parse_asset(assetType), limit=limit, locale=locale, store=store
    )


@router.get("/press")
async def press(
    symbol: str = Query(...),
    assetType: str | None = None,
    locale: str | None = None,
    limit: int = Query(default=40, ge=1, le=60),
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    store = await market_store_for_user(db, user)
    return await content_svc.resolve_press(
        symbol, _parse_asset(assetType), limit=limit, locale=locale, store=store
    )


@router.get("/sentiment")
async def sentiment(
    symbol: str | None = None,
    assetType: str | None = None,
    _user: User | None = Depends(get_optional_user),
) -> dict:
    return await content_svc.resolve_sentiment(symbol, _parse_asset(assetType))
