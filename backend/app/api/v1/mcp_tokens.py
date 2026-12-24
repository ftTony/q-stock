"""User MCP access tokens — list / create / revoke."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.models.user import User
from app.services import mcp_tokens as mcp_svc

router = APIRouter(prefix="/user", dependencies=[Depends(enforce_rate_limit)])


class CreateMcpTokenBody(BaseModel):
    label: str | None = Field(default=None, max_length=64)


@router.get("/mcp-tokens")
async def list_tokens(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    tokens = await mcp_svc.list_mcp_tokens(db, user.id)
    return {"tokens": tokens}


@router.post("/mcp-tokens")
async def create_token(
    body: CreateMcpTokenBody | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    created = await mcp_svc.create_mcp_token(
        db, user_id=user.id, label=(body.label if body else None)
    )
    return {
        "id": created["id"],
        "label": created["label"],
        "prefix": created["prefix"],
        # Plaintext shown once — client must copy now.
        "token": created["token"],
    }


@router.delete("/mcp-tokens/{token_id}")
async def delete_token(
    token_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    tid = (token_id or "").strip()
    if not tid:
        raise AppError("Missing id", code="VALIDATION_ERROR", status_code=400)
    ok = await mcp_svc.revoke_mcp_token(db, user_id=user.id, token_id=tid)
    if not ok:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    return {"ok": True}
