"""FastAPI /api/v1/ai — quota, analyze, review, chart-read, compare, scenario."""

from __future__ import annotations

import json
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.core.redis_client import cache_delete, cache_get, cache_set
from app.models.ai import ReviewNote
from app.models.user import User
from app.services import ai_config as ai_cfg
from app.services import ai_features as feats
from app.services import ai_guardrails as guards
from app.services import ai_llm
from app.services import ai_quota
from app.services import ai_sessions as sessions_svc
from app.services.ai_context import build_symbol_snapshot

router = APIRouter(prefix="/ai", dependencies=[Depends(enforce_rate_limit)])

ASSET = {"stock", "hk", "crypto", "cn"}
ANALYZE_TTL = 24 * 60 * 60
FEATURE_TTL = 30 * 60


class ReviewBody(BaseModel):
    period: str = "day"
    locale: str | None = Field(default=None, max_length=12)
    save: bool | None = True


class ChartReadBody(BaseModel):
    symbol: str = Field(min_length=1, max_length=20)
    assetType: str
    locale: str | None = Field(default=None, max_length=12)
    fromMs: float | None = None
    toMs: float | None = None


class CompareBody(BaseModel):
    items: list[dict[str, str]] = Field(min_length=2, max_length=4)
    locale: str | None = Field(default=None, max_length=12)


class ScenarioBody(BaseModel):
    symbol: str = Field(min_length=1, max_length=20)
    assetType: str
    locale: str | None = Field(default=None, max_length=12)


class ChatBody(BaseModel):
    symbol: str = Field(min_length=1, max_length=20)
    assetType: str
    locale: str | None = Field(default=None, max_length=12)
    fromMs: float | None = None
    toMs: float | None = None
    messages: list[dict[str, str]] = Field(min_length=1, max_length=24)


class SessionSaveBody(BaseModel):
    id: str | None = Field(default=None, max_length=64)
    symbol: str = Field(min_length=1, max_length=20)
    assetType: str
    messages: list[dict[str, str]] = Field(min_length=1, max_length=40)


async def _require_ai_quota(db: AsyncSession, user: User) -> dict[str, Any]:
    config = await ai_cfg.resolve_ai_config(db, user.id)
    if config and config.get("source") == "user":
        q = ai_quota.peek_quota_for_user(user)
        return {**q, "ok": True, "mode": "byok"}
    return await ai_quota.consume_ai_quota(db, user, 1)


def _parse_asset(v: str | None) -> str:
    return v if v in ASSET else "stock"


@router.get("/quota")
async def get_quota(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    _ = db
    return ai_quota.peek_quota_for_user(user)


@router.get("/analyze")
async def analyze(
    symbol: str = Query(...),
    assetType: str | None = None,
    locale: str = "en",
    refresh: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    asset_type = _parse_asset(assetType)
    sym = symbol.upper()
    cache_key = f"ai:trend:{user.id}:{asset_type}:{sym}:{locale}"
    configured = await ai_cfg.is_ai_configured(db, user.id)

    if not configured:
        result = await feats.analyze_trend(
            db, user_id=user.id, symbol=sym, asset_type=asset_type, locale=locale
        )
        return {**result, "cached": False, "symbol": sym, "assetType": asset_type}

    if refresh != "1":
        hit = await cache_get(cache_key)
        if hit:
            try:
                data = json.loads(hit)
                return {**data, "cached": True, "symbol": sym, "assetType": asset_type}
            except json.JSONDecodeError:
                pass
    else:
        await cache_delete(cache_key)

    # Match Next: consume even for BYOK on analyze path
    quota_snap = await ai_quota.consume_ai_quota(db, user, 1)
    try:
        result = await feats.analyze_trend(
            db, user_id=user.id, symbol=sym, asset_type=asset_type, locale=locale
        )
        await cache_set(cache_key, json.dumps(result, default=str), ANALYZE_TTL)
        return {
            **result,
            "cached": False,
            "symbol": sym,
            "assetType": asset_type,
            "quota": {
                "used": quota_snap["used"],
                "limit": quota_snap["limit"],
                "remaining": quota_snap["remaining"],
            },
        }
    except Exception as exc:  # noqa: BLE001
        raise AppError(
            str(exc) or "AI analyze failed",
            code="AI_ANALYZE_FAILED",
            status_code=502,
            details={"available": False, "degraded": True, "cached": False},
        ) from exc


@router.get("/review")
async def list_review_notes(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    res = await db.execute(
        select(ReviewNote)
        .where(ReviewNote.userId == user.id)
        .order_by(ReviewNote.createdAt.desc())
        .limit(10)
    )
    notes = [
        {
            "id": n.id,
            "period": n.period,
            "content": n.content,
            "sourceOrderIds": n.sourceOrderIds or [],
            "createdAt": n.createdAt.isoformat() if n.createdAt else None,
        }
        for n in res.scalars()
    ]
    return {"notes": notes}


@router.post("/review")
async def create_review(
    body: ReviewBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    period = body.period if body.period in {"day", "week"} else "day"
    await _require_ai_quota(db, user)
    return await feats.build_trade_review(
        db,
        user_id=user.id,
        period=period,
        locale=body.locale or "en",
        save=body.save is not False,
    )


@router.post("/chart-read")
async def chart_read(
    body: ChartReadBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if body.assetType not in ASSET:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    if not await ai_cfg.is_ai_configured(db, user.id):
        raise AppError(
            "AI is not configured",
            code="AI_NOT_CONFIGURED",
            status_code=503,
            details={"disclaimer": guards.ai_disclaimer("en")},
        )
    sym = body.symbol.upper()
    locale = body.locale or "en"
    region = ""
    if body.fromMs is not None and body.toMs is not None:
        region = f":{min(body.fromMs, body.toMs)}-{max(body.fromMs, body.toMs)}"
    cache_key = f"ai:chart:{user.id}:{body.assetType}:{sym}:{locale}{region}"
    hit = await cache_get(cache_key)
    if hit:
        try:
            return {**json.loads(hit), "cached": True}
        except json.JSONDecodeError:
            pass
    await ai_quota.consume_ai_quota(db, user, 1)
    result = await feats.read_chart(
        db,
        user_id=user.id,
        symbol=sym,
        asset_type=body.assetType,
        locale=locale,
        from_ms=body.fromMs,
        to_ms=body.toMs,
    )
    await cache_set(cache_key, json.dumps(result, default=str), FEATURE_TTL)
    return {**result, "cached": False}


@router.post("/compare")
async def compare(
    body: CompareBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    items = []
    for it in body.items:
        sym = str(it.get("symbol") or "").upper().strip()
        at = str(it.get("assetType") or "")
        if not sym or at not in ASSET:
            raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
        items.append({"symbol": sym, "assetType": at})
    if len(items) < 2:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    if not await ai_cfg.is_ai_configured(db, user.id):
        raise AppError(
            "AI is not configured",
            code="AI_NOT_CONFIGURED",
            status_code=503,
            details={"disclaimer": guards.ai_disclaimer("en")},
        )
    locale = body.locale or "en"
    key_parts = ",".join(f"{i['assetType']}:{i['symbol']}" for i in items)
    cache_key = f"ai:compare:{user.id}:{key_parts}:{locale}"
    hit = await cache_get(cache_key)
    if hit:
        try:
            return {**json.loads(hit), "cached": True}
        except json.JSONDecodeError:
            pass
    await ai_quota.consume_ai_quota(db, user, 1)
    result = await feats.compare_symbols(
        db, user_id=user.id, items=items, locale=locale
    )
    await cache_set(cache_key, json.dumps(result, default=str), FEATURE_TTL)
    return {**result, "cached": False}


@router.post("/scenario")
async def scenario(
    body: ScenarioBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if body.assetType not in ASSET:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    await _require_ai_quota(db, user)
    return await feats.build_scenario(
        db,
        user_id=user.id,
        symbol=body.symbol.upper(),
        asset_type=body.assetType,
        locale=body.locale or "en",
    )


@router.post("/chat")
async def chat(
    body: ChatBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> StreamingResponse:
    if body.assetType not in ASSET:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    for m in body.messages:
        if m.get("role") not in {"user", "assistant", "system"}:
            raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
        if not isinstance(m.get("content"), str) or not m["content"].strip():
            raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)

    await _require_ai_quota(db, user)
    config = await ai_cfg.resolve_ai_config(db, user.id)
    if not config:
        raise AppError(
            "AI is not configured",
            code="AI_NOT_CONFIGURED",
            status_code=503,
            details={"disclaimer": guards.ai_disclaimer("en")},
        )

    sym = body.symbol.upper()
    locale = body.locale or "en"
    # Inject compact market context (no multi-step tools — small-host safe).
    snap = await build_symbol_snapshot(
        symbol=sym, asset_type=body.assetType, include_candles=True, news_limit=4
    )
    region_note = ""
    if body.fromMs is not None and body.toMs is not None:
        region_note = "A chart time region is attached; interpret only provided features."
    system = guards.calm_market_system_prompt(
        locale=locale,
        locked_symbol=sym,
        locked_asset_type=body.assetType,
        extra=(
            f"{region_note} Context JSON follows — use it before inventing facts.\n"
            f"{json.dumps({'snapshot': {'quote': snap.get('quote'), 'candles': snap.get('candles'), 'news': (snap.get('news') or [])[:3], 'sources': snap.get('sources')}}, default=str)}"
        ),
    )
    messages = [
        {"role": m["role"], "content": m["content"]}
        for m in body.messages
        if m["role"] in {"user", "assistant", "system"}
    ]

    async def gen():
        try:
            async for chunk in ai_llm.stream_text(
                config, system=system, messages=messages, temperature=0.4
            ):
                yield chunk
        except AppError as exc:
            yield f"\n[error] {exc.message}"
        except Exception as exc:  # noqa: BLE001
            yield f"\n[error] {exc}"

    return StreamingResponse(
        gen(),
        media_type="text/plain; charset=utf-8",
        headers={
            "X-AI-Disclaimer": quote(guards.ai_disclaimer(locale), safe=""),
            "X-AI-Symbol": sym,
        },
    )


@router.get("/chat/sessions")
async def list_or_latest_sessions(
    symbol: str = Query(...),
    assetType: str | None = None,
    latest: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    asset_type = _parse_asset(assetType)
    if latest == "1":
        session = await sessions_svc.latest_session(
            db, user.id, symbol, asset_type
        )
        if not session:
            return {"session": None}
        return {
            "session": {
                "id": session["id"],
                "symbol": session["symbol"],
                "assetType": session["assetType"],
                "title": session["title"],
                "updatedAt": session["updatedAt"],
                "messages": [
                    {"role": m["role"], "content": m["content"]}
                    for m in session["messages"]
                ],
            }
        }
    return {
        "sessions": await sessions_svc.list_sessions(
            db, user.id, symbol=symbol, asset_type=asset_type
        )
    }


@router.put("/chat/sessions")
async def save_chat_session(
    body: SessionSaveBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if body.assetType not in ASSET:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    sid = await sessions_svc.save_session(
        db,
        user.id,
        session_id=body.id,
        symbol=body.symbol,
        asset_type=body.assetType,
        messages=body.messages,
    )
    return {"id": sid}


@router.get("/chat/sessions/{session_id}")
async def get_chat_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    session = await sessions_svc.get_session(db, user.id, session_id)
    if not session:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    return {"session": session}


@router.delete("/chat/sessions/{session_id}")
async def delete_chat_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    await sessions_svc.delete_session(db, user.id, session_id)
    return {"ok": True}
