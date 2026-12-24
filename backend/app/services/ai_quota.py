"""Platform AI quota consume/peek — parity with frontend/src/lib/ai/usage.ts."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.user import User
from app.services.entitlements import PRO_AI_MONTHLY_LIMIT, is_pro_active, peek_ai_quota


def _period_key(d: datetime | None = None) -> str:
    d = d or datetime.now(timezone.utc)
    return f"{d.year}-{d.month:02d}"


async def ensure_pro_period(db: AsyncSession, user: User) -> User:
    if not is_pro_active(user):
        return user
    key = _period_key()
    if user.aiUsagePeriod == key:
        return user
    user.aiUsagePeriod = key
    user.aiPeriodUsageCount = 0
    await db.commit()
    await db.refresh(user)
    return user


async def consume_ai_quota(db: AsyncSession, user: User, cost: int = 1) -> dict:
    """Consume platform quota. Caller must skip this for BYOK."""
    if cost < 1:
        raise AppError("Invalid AI cost", code="VALIDATION_ERROR", status_code=400)
    user = await ensure_pro_period(db, user)
    if is_pro_active(user):
        used = int(user.aiPeriodUsageCount or 0)
        limit = PRO_AI_MONTHLY_LIMIT
        if used + cost > limit:
            raise AppError(
                "AI quota exceeded",
                code="AI_QUOTA_EXCEEDED",
                status_code=429,
                details={
                    "used": used,
                    "limit": limit,
                    "remaining": max(0, limit - used),
                    "mode": "pro",
                },
            )
        user.aiPeriodUsageCount = used + cost
        await db.commit()
        await db.refresh(user)
        return {
            "ok": True,
            "used": used + cost,
            "limit": limit,
            "remaining": max(0, limit - used - cost),
            "mode": "pro",
        }

    used = int(user.aiUsageCount or 0)
    limit = int(user.aiUsageLimit or 5)
    if used + cost > limit:
        raise AppError(
            "AI quota exceeded",
            code="AI_QUOTA_EXCEEDED",
            status_code=429,
            details={
                "used": used,
                "limit": limit,
                "remaining": max(0, limit - used),
                "mode": "free",
            },
        )
    user.aiUsageCount = used + cost
    await db.commit()
    await db.refresh(user)
    return {
        "ok": True,
        "used": used + cost,
        "limit": limit,
        "remaining": max(0, limit - used - cost),
        "mode": "free",
    }


def peek_quota_for_user(user: User) -> dict:
    return peek_ai_quota(user)
