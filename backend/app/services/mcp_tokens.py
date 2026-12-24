"""User MCP Bearer tokens — SHA-256 hash only; plaintext shown once."""

from __future__ import annotations

import base64
import hashlib
import secrets
import time
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.ids import new_id
from app.models.user import UserMcpToken

TOKEN_PREFIX = "qsk_mcp_"
MAX_ACTIVE_TOKENS = 10
LABEL_MAX = 64


def hash_mcp_token(plaintext: str) -> str:
    return hashlib.sha256(plaintext.encode("utf-8")).hexdigest()


def generate_mcp_token_plaintext() -> str:
    raw = base64.urlsafe_b64encode(secrets.token_bytes(24)).decode("ascii").rstrip("=")
    return f"{TOKEN_PREFIX}{raw}"


def mcp_token_prefix(plaintext: str) -> str:
    return plaintext[: min(16, len(plaintext))]


async def list_mcp_tokens(db: AsyncSession, user_id: str) -> list[dict]:
    res = await db.execute(
        select(UserMcpToken)
        .where(UserMcpToken.userId == user_id, UserMcpToken.revokedAt.is_(None))
        .order_by(UserMcpToken.createdAt.desc())
        .limit(MAX_ACTIVE_TOKENS)
    )
    rows = list(res.scalars())
    return [
        {
            "id": r.id,
            "label": r.label,
            "prefix": r.prefix,
            "createdAt": r.createdAt.isoformat() if r.createdAt else None,
            "lastUsedAt": r.lastUsedAt.isoformat() if r.lastUsedAt else None,
        }
        for r in rows
    ]


async def create_mcp_token(
    db: AsyncSession, *, user_id: str, label: str | None = None
) -> dict:
    active = int(
        await db.scalar(
            select(func.count())
            .select_from(UserMcpToken)
            .where(UserMcpToken.userId == user_id, UserMcpToken.revokedAt.is_(None))
        )
        or 0
    )
    if active >= MAX_ACTIVE_TOKENS:
        raise AppError(
            f"Too many MCP tokens (max {MAX_ACTIVE_TOKENS}). Revoke one first.",
            code="MCP_TOKEN_LIMIT",
            status_code=400,
        )

    clean_label = str(label or "").strip()[:LABEL_MAX]
    token = generate_mcp_token_plaintext()
    token_hash = hash_mcp_token(token)
    prefix = mcp_token_prefix(token)
    row = UserMcpToken(
        id=new_id(),
        userId=user_id,
        label=clean_label,
        tokenHash=token_hash,
        prefix=prefix,
        createdAt=datetime.now(timezone.utc),
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return {
        "id": row.id,
        "label": row.label,
        "prefix": row.prefix,
        "token": token,
    }


async def revoke_mcp_token(db: AsyncSession, *, user_id: str, token_id: str) -> bool:
    res = await db.execute(
        select(UserMcpToken).where(
            UserMcpToken.id == token_id,
            UserMcpToken.userId == user_id,
            UserMcpToken.revokedAt.is_(None),
        )
    )
    row = res.scalar_one_or_none()
    if not row:
        return False
    row.revokedAt = datetime.now(timezone.utc)
    await db.commit()
    return True


async def verify_mcp_bearer_token(
    db: AsyncSession, plaintext: str
) -> dict | None:
    raw = plaintext.strip()
    if not raw.startswith(TOKEN_PREFIX) or len(raw) < 20:
        return None
    token_hash = hash_mcp_token(raw)
    res = await db.execute(
        select(UserMcpToken).where(UserMcpToken.tokenHash == token_hash)
    )
    row = res.scalar_one_or_none()
    if not row or row.revokedAt is not None:
        return None

    now = time.time()
    last = row.lastUsedAt.timestamp() if row.lastUsedAt else 0.0
    if now - last > 60:
        row.lastUsedAt = datetime.now(timezone.utc)
        await db.commit()

    return {"userId": row.userId, "tokenId": row.id}
