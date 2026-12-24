"""Paginated equity screener used by the symbol side drawer."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, get_optional_user
from app.core.db import get_db
from app.models.user import User
from app.services.market.context import market_store_for_user
from app.services.market.futu_http import futu_configured
from app.services.market.futu_screener import get_futu_screener_page
from app.services.market.screener_fallback import get_fallback_screener_page
from app.services.market.screener_model import (
    parse_filters,
    parse_screener_market,
    parse_sort_field,
)

router = APIRouter(dependencies=[Depends(enforce_rate_limit)])
log = logging.getLogger(__name__)


def _empty_page(message: str) -> dict:
    return {
        "error": message,
        "rows": [],
        "nextKey": "",
        "hasMore": False,
        "total": 0,
        "source": "popular",
    }


@router.get("/screener")
async def screener(
    request: Request,
    assetType: str | None = None,
    nextKey: str = "",
    pageSize: int = Query(default=25, ge=10, le=50),
    sortField: str | None = None,
    sortDirection: str | None = None,
    sortDir: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    try:
        store = await market_store_for_user(db, user)
        market = parse_screener_market(assetType)
        # Collect query params for filter parsing (legacy flat + ranges JSON).
        raw = {k: request.query_params.get(k) for k in request.query_params.keys()}
        filters = parse_filters(raw)
        field = parse_sort_field(sortField)
        direction = (
            "asc"
            if (sortDirection or sortDir or "").lower() == "asc"
            else "desc"
        )
        args = {
            "market": market,
            "next_key": nextKey or "",
            "page_size": pageSize,
            "filters": filters,
            "sort_field": field,
            "sort_direction": direction,  # type: ignore[arg-type]
            "store": store,
        }
        if futu_configured(store):
            try:
                return await get_futu_screener_page(**args)
            except Exception as exc:  # noqa: BLE001
                log.warning("[screener] futu failed, fallback: %s", exc)
        return await get_fallback_screener_page(**args)
    except Exception as exc:  # noqa: BLE001
        log.exception("screener")
        return _empty_page(str(exc) or "Screener failed")
