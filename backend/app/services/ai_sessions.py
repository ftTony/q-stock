"""AI chat session CRUD — parity with frontend chat-sessions.ts."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.ids import new_id
from app.models.ai import AiChatMessage, AiChatSession

MAX_MESSAGES = 40
MAX_SESSIONS_LIST = 30


def _preview_title(messages: list[dict[str, str]]) -> str:
    first = next(
        (m for m in messages if m.get("role") == "user" and (m.get("content") or "").strip()),
        None,
    )
    text = ((first or {}).get("content") or "对话").strip()
    text = " ".join(text.split())
    return text if len(text) <= 48 else f"{text[:48]}…"


async def list_sessions(
    db: AsyncSession,
    user_id: str,
    *,
    symbol: str,
    asset_type: str,
    limit: int = MAX_SESSIONS_LIST,
) -> list[dict]:
    take = min(limit, 50)
    res = await db.execute(
        select(AiChatSession)
        .where(
            AiChatSession.userId == user_id,
            AiChatSession.symbol == symbol.upper(),
            AiChatSession.assetType == asset_type,
        )
        .order_by(AiChatSession.updatedAt.desc())
        .limit(take)
    )
    sessions = list(res.scalars())
    out = []
    for s in sessions:
        count = await db.scalar(
            select(func.count())
            .select_from(AiChatMessage)
            .where(AiChatMessage.sessionId == s.id)
        )
        out.append(
            {
                "id": s.id,
                "symbol": s.symbol,
                "assetType": s.assetType,
                "title": s.title,
                "messageCount": int(count or 0),
                "createdAt": s.createdAt.isoformat() if s.createdAt else None,
                "updatedAt": s.updatedAt.isoformat() if s.updatedAt else None,
            }
        )
    return out


async def latest_session(
    db: AsyncSession, user_id: str, symbol: str, asset_type: str
) -> dict | None:
    res = await db.execute(
        select(AiChatSession)
        .where(
            AiChatSession.userId == user_id,
            AiChatSession.symbol == symbol.upper(),
            AiChatSession.assetType == asset_type,
        )
        .order_by(AiChatSession.updatedAt.desc())
        .limit(1)
    )
    session = res.scalar_one_or_none()
    if not session:
        return None
    return await get_session(db, user_id, session.id)


async def get_session(db: AsyncSession, user_id: str, session_id: str) -> dict | None:
    session = await db.get(AiChatSession, session_id)
    if not session or session.userId != user_id:
        return None
    msgs = await db.execute(
        select(AiChatMessage)
        .where(AiChatMessage.sessionId == session.id)
        .order_by(AiChatMessage.createdAt.asc())
    )
    return {
        "id": session.id,
        "symbol": session.symbol,
        "assetType": session.assetType,
        "title": session.title,
        "updatedAt": session.updatedAt.isoformat() if session.updatedAt else None,
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "createdAt": m.createdAt.isoformat() if m.createdAt else None,
            }
            for m in msgs.scalars()
        ],
    }


async def save_session(
    db: AsyncSession,
    user_id: str,
    *,
    session_id: str | None,
    symbol: str,
    asset_type: str,
    messages: list[dict[str, str]],
) -> str:
    cleaned = [
        {"role": m["role"], "content": m["content"].strip()}
        for m in messages
        if m.get("role") in {"user", "assistant"}
        and isinstance(m.get("content"), str)
        and m["content"].strip()
    ][-MAX_MESSAGES:]
    if not cleaned:
        raise AppError("Empty messages", code="EMPTY_MESSAGES", status_code=400)
    title = _preview_title(cleaned)
    now = datetime.now(timezone.utc)
    sym = symbol.upper()

    if session_id:
        session = await db.get(AiChatSession, session_id)
        if not session or session.userId != user_id:
            raise AppError("Not found", code="NOT_FOUND", status_code=404)
        await db.execute(
            delete(AiChatMessage).where(AiChatMessage.sessionId == session.id)
        )
        session.title = title
        session.symbol = sym
        session.assetType = asset_type
        session.updatedAt = now
        sid = session.id
    else:
        sid = new_id()
        db.add(
            AiChatSession(
                id=sid,
                userId=user_id,
                symbol=sym,
                assetType=asset_type,
                title=title,
                createdAt=now,
                updatedAt=now,
            )
        )

    for m in cleaned:
        db.add(
            AiChatMessage(
                id=new_id(),
                sessionId=sid,
                role=m["role"],
                content=m["content"],
                createdAt=now,
            )
        )
    await db.commit()
    return sid


async def delete_session(db: AsyncSession, user_id: str, session_id: str) -> None:
    session = await db.get(AiChatSession, session_id)
    if not session or session.userId != user_id:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    await db.delete(session)
    await db.commit()
