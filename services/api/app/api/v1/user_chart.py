"""User chart prefs + custom indicator scripts (cloud sync)."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.core.ids import new_id
from app.models.user import User, UserChartIndicator
from app.services.user_chart_prefs import (
    MAX_INDICATOR_FAVORITES,
    normalize_chart_prefs,
    parse_iso_ms,
)

router = APIRouter(prefix="/user", dependencies=[Depends(enforce_rate_limit)])

MAX_USER_CHART_INDICATORS = 16
MAX_USER_CHART_INDICATOR_SOURCE = 32 * 1024


class ChartPrefsPut(BaseModel):
    indicatorFavorites: list[str] = Field(default_factory=list, max_length=MAX_INDICATOR_FAVORITES)
    updatedAt: str


class ChartIndicatorUpsert(BaseModel):
    id: str | None = Field(default=None, min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=64)
    shortLabel: str = Field(min_length=1, max_length=24)
    lang: str = Field(pattern="^(ts|py)$")
    pane: str = Field(pattern="^(candle|separate)$")
    source: str = Field(min_length=1, max_length=MAX_USER_CHART_INDICATOR_SOURCE)
    updatedAt: str | None = None


def _serialize_indicator(row: UserChartIndicator) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "shortLabel": row.shortLabel,
        "lang": "py" if row.lang == "py" else "ts",
        "pane": "candle" if row.pane == "candle" else "separate",
        "source": row.source,
        "updatedAt": row.updatedAt.isoformat().replace("+00:00", "Z")
        if row.updatedAt
        else datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "createdAt": row.createdAt.isoformat().replace("+00:00", "Z")
        if row.createdAt
        else datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }


@router.get("/chart-prefs")
async def get_chart_prefs(user: User = Depends(require_user)) -> dict:
    return {"prefs": normalize_chart_prefs(user.chartPrefs)}


@router.put("/chart-prefs")
async def put_chart_prefs(
    body: ChartPrefsPut,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    favorites = [
        s.strip()
        for s in body.indicatorFavorites
        if isinstance(s, str) and s.strip()
    ][:MAX_INDICATOR_FAVORITES]
    if not body.updatedAt or not body.updatedAt.strip():
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)

    incoming = {
        "indicatorFavorites": favorites,
        "updatedAt": body.updatedAt.strip(),
    }
    current = normalize_chart_prefs(user.chartPrefs)
    incoming_t = parse_iso_ms(incoming["updatedAt"])
    current_t = parse_iso_ms(current["updatedAt"])
    # Server LWW: keep newer blob.
    next_prefs = incoming if incoming_t >= current_t else current
    user.chartPrefs = next_prefs
    await db.commit()
    await db.refresh(user)
    return {"prefs": normalize_chart_prefs(user.chartPrefs)}


@router.get("/chart-indicators")
async def list_chart_indicators(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    res = await db.execute(
        select(UserChartIndicator)
        .where(UserChartIndicator.userId == user.id)
        .order_by(UserChartIndicator.updatedAt.desc())
        .limit(MAX_USER_CHART_INDICATORS)
    )
    rows = list(res.scalars())
    return {"items": [_serialize_indicator(r) for r in rows]}


@router.put("/chart-indicators")
async def upsert_chart_indicator(
    body: ChartIndicatorUpsert,
    response: Response,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    name = body.name.strip()
    short_label = body.shortLabel.strip()
    source = body.source
    if not name or not short_label or not source:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)

    if body.id:
        existing = await db.scalar(
            select(UserChartIndicator).where(
                UserChartIndicator.id == body.id,
                UserChartIndicator.userId == user.id,
            )
        )
        if existing:
            existing.name = name
            existing.shortLabel = short_label
            existing.lang = body.lang
            existing.pane = body.pane
            existing.source = source
            await db.commit()
            await db.refresh(existing)
            return {"item": _serialize_indicator(existing)}

        count = await db.scalar(
            select(func.count())
            .select_from(UserChartIndicator)
            .where(UserChartIndicator.userId == user.id)
        )
        if int(count or 0) >= MAX_USER_CHART_INDICATORS:
            raise AppError(
                "Limit reached",
                code="VALIDATION_ERROR",
                status_code=400,
                details={"max": MAX_USER_CHART_INDICATORS},
            )
        row = UserChartIndicator(
            id=body.id,
            userId=user.id,
            name=name,
            shortLabel=short_label,
            lang=body.lang,
            pane=body.pane,
            source=source,
        )
        db.add(row)
        await db.commit()
        await db.refresh(row)
        response.status_code = 201
        return {"item": _serialize_indicator(row)}

    count = await db.scalar(
        select(func.count())
        .select_from(UserChartIndicator)
        .where(UserChartIndicator.userId == user.id)
    )
    if int(count or 0) >= MAX_USER_CHART_INDICATORS:
        raise AppError(
            "Limit reached",
            code="VALIDATION_ERROR",
            status_code=400,
            details={"max": MAX_USER_CHART_INDICATORS},
        )

    row = UserChartIndicator(
        id=new_id(),
        userId=user.id,
        name=name,
        shortLabel=short_label,
        lang=body.lang,
        pane=body.pane,
        source=source,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    response.status_code = 201
    return {"item": _serialize_indicator(row)}


@router.delete("/chart-indicators")
async def delete_chart_indicator(
    id: str = Query(..., min_length=1),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    existing = await db.scalar(
        select(UserChartIndicator).where(
            UserChartIndicator.id == id,
            UserChartIndicator.userId == user.id,
        )
    )
    if not existing:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    await db.delete(existing)
    await db.commit()
    return {"ok": True}
