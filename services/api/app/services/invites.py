"""Invite code helpers (mint + register URL) — multi-use personal code."""

from __future__ import annotations

import secrets
from urllib.parse import quote

from sqlalchemy import asc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.ids import new_id
from app.core.settings import get_settings
from app.models.user import InviteCode
from app.services.locale import from_db_locale

# One personal multi-use invite code per user (not a stack of 3).
INITIAL_INVITE_COUNT = 1
AI_USAGE_INVITE_BONUS = 5
_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"


def generate_invite_code(length: int = 16) -> str:
    return "".join(secrets.choice(_ALPHABET) for _ in range(length))


def app_base_url() -> str:
    return get_settings().app_url.rstrip("/") or "http://localhost:3000"


def localized_path(locale: str, path: str = "/") -> str:
    """Match src/i18n/config localizedPath (default locale = en → no prefix)."""
    raw = path if path.startswith("/") else f"/{path}"
    suffix = "" if raw == "/" else raw
    if not locale or locale == "en":
        return suffix or "/"
    return f"/{locale}{suffix}"


def invite_register_url(*, base_url: str, locale: str, code: str) -> str:
    base = base_url.rstrip("/")
    return f"{base}{localized_path(locale, '/register')}?invite={quote(code, safe='')}"


async def _create_unique_invite_code(db: AsyncSession, owner_id: str) -> str:
    for _ in range(8):
        code = generate_invite_code()
        existing = await db.scalar(select(InviteCode.id).where(InviteCode.code == code))
        if existing:
            continue
        db.add(InviteCode(id=new_id(), code=code, ownerId=owner_id))
        await db.flush()
        return code
    raise RuntimeError("Failed to mint invite code")


async def ensure_user_invite_codes(db: AsyncSession, user_id: str) -> None:
    count = await db.scalar(
        select(func.count()).select_from(InviteCode).where(InviteCode.ownerId == user_id)
    )
    if int(count or 0) > 0:
        return
    for _ in range(INITIAL_INVITE_COUNT):
        await _create_unique_invite_code(db, user_id)
    await db.commit()


async def get_primary_invite_code(db: AsyncSession, user_id: str) -> InviteCode | None:
    """Prefer oldest code as the stable shareable identity."""
    res = await db.execute(
        select(InviteCode)
        .where(InviteCode.ownerId == user_id)
        .order_by(asc(InviteCode.createdAt))
        .limit(1)
    )
    return res.scalar_one_or_none()


async def grant_invite_ai_bonus(
    db: AsyncSession, owner_id: str, bonus: int = AI_USAGE_INVITE_BONUS
) -> None:
    """Grant inviter +N lifetime AI uses after a successful invite redeem."""
    if bonus < 1:
        return
    from app.models.user import User

    owner = await db.get(User, owner_id)
    if not owner:
        return
    owner.aiUsageLimit = int(owner.aiUsageLimit or 5) + bonus


def invite_locale_label(db_locale: str | None) -> str:
    return from_db_locale(db_locale)
