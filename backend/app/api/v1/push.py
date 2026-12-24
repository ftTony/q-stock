"""Web Push VAPID + subscription CRUD."""

from __future__ import annotations

from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, Request
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.core.ids import new_id
from app.models.push import PushSubscription
from app.models.user import User
from app.services.push_vapid import get_vapid_public_key, is_push_configured

router = APIRouter(prefix="/push", dependencies=[Depends(enforce_rate_limit)])


class PushKeys(BaseModel):
    p256dh: str = Field(min_length=1, max_length=256)
    auth: str = Field(min_length=1, max_length=256)


class SubscribeBody(BaseModel):
    endpoint: str = Field(min_length=8, max_length=2048)
    keys: PushKeys


@router.get("/vapid-public-key")
async def vapid_public_key() -> dict:
    public_key = get_vapid_public_key()
    if not public_key:
        raise AppError(
            "Push not configured",
            code="PUSH_NOT_CONFIGURED",
            status_code=503,
            details={"publicKey": None},
        )
    return {"publicKey": public_key}


@router.get("/subscribe")
async def subscribe_status(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    configured = is_push_configured()
    count = 0
    if configured:
        res = await db.execute(
            select(func.count())
            .select_from(PushSubscription)
            .where(PushSubscription.userId == user.id)
        )
        count = int(res.scalar_one() or 0)
    return {
        "configured": configured,
        "subscribed": count > 0,
        "count": count,
    }


@router.post("/subscribe")
async def subscribe(
    body: SubscribeBody,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if not is_push_configured():
        raise AppError("Push not configured", code="PUSH_NOT_CONFIGURED", status_code=503)

    # Basic URL check without requiring HttpUrl parse quirks
    if not body.endpoint.startswith("https://") and not body.endpoint.startswith(
        "http://"
    ):
        raise AppError("Invalid input", code="INVALID_INPUT", status_code=400)

    ua = (request.headers.get("user-agent") or "")[:512] or None
    res = await db.execute(
        select(PushSubscription).where(PushSubscription.endpoint == body.endpoint)
    )
    row = res.scalar_one_or_none()
    if row:
        row.userId = user.id
        row.p256dh = body.keys.p256dh
        row.auth = body.keys.auth
        row.userAgent = ua
    else:
        db.add(
            PushSubscription(
                id=new_id(),
                userId=user.id,
                endpoint=body.endpoint,
                p256dh=body.keys.p256dh,
                auth=body.keys.auth,
                userAgent=ua,
            )
        )
    await db.commit()
    return {"ok": True}


@router.delete("/subscribe")
async def unsubscribe(
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    endpoint: str | None = None
    try:
        raw = await request.json()
        if isinstance(raw, dict) and isinstance(raw.get("endpoint"), str):
            endpoint = raw["endpoint"]
    except Exception:
        endpoint = None

    stmt = delete(PushSubscription).where(PushSubscription.userId == user.id)
    if endpoint:
        stmt = stmt.where(PushSubscription.endpoint == endpoint)
    await db.execute(stmt)
    await db.commit()
    return {"ok": True}
