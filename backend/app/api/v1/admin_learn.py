"""Admin Learn article import (Bearer LEARN_IMPORT_SECRET)."""

from __future__ import annotations

import os
from typing import Any, Literal

from fastapi import APIRouter, Depends, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.errors import AppError
from app.services.learn_import import upsert_learn_articles

router = APIRouter(prefix="/admin/learn")


class LearnArticleIn(BaseModel):
    slug: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=32)
    ctaHref: str | None = Field(default=None, max_length=200)
    status: Literal["draft", "published"] | None = None
    sortOrder: int | None = None
    title: dict[str, str]
    summary: dict[str, str]
    paragraphs: dict[str, list[str]]
    sections: dict[str, list[Any]] | None = None
    faq: dict[str, list[Any]] | None = None
    links: dict[str, list[Any]] | None = None
    sourceNote: dict[str, str] | None = None
    author: str | None = None


class ImportBody(BaseModel):
    articles: list[LearnArticleIn] = Field(min_length=1, max_length=50)


def _authorized(authorization: str | None) -> bool:
    secret = (os.environ.get("LEARN_IMPORT_SECRET") or "").strip()
    if not secret:
        return False
    if not authorization or not authorization.lower().startswith("bearer "):
        return False
    token = authorization.split(" ", 1)[1].strip()
    return bool(token) and token == secret


@router.post("/articles")
async def import_articles(
    body: ImportBody,
    db: AsyncSession = Depends(get_db),
    authorization: str | None = Header(default=None),
) -> JSONResponse:
    if not _authorized(authorization):
        raise AppError("Unauthorized", code="UNAUTHORIZED", status_code=401)

    items = [a.model_dump(exclude_none=True) for a in body.articles]
    result = await upsert_learn_articles(db, items)
    ok = len(result["errors"]) == 0
    payload = {
        "ok": ok,
        "upserted": result["upserted"],
        "published": result["published"],
        "errors": result["errors"],
        "snapshotCount": result.get("snapshotCount", 0),
    }
    # 207 Multi-Status when partial errors (parity with Next)
    return JSONResponse(content=payload, status_code=200 if ok else 207)
