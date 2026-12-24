"""Disk snapshot for Learn (parity with src/lib/learn/snapshot.ts + from-db.ts)."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.learn import LearnArticle


def learn_data_dir() -> Path:
    explicit = (os.environ.get("LEARN_DATA_DIR") or "").strip()
    if explicit:
        return Path(explicit)
    # backend/app/services → repo root
    repo = Path(__file__).resolve().parents[3]
    return repo / "frontend" / "data" / "learn"


def _as_string_array(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [x for x in value if isinstance(x, str)]


def _read_body(json_val: Any) -> dict[str, Any]:
    if isinstance(json_val, list):
        return {"paragraphs": _as_string_array(json_val)}
    if isinstance(json_val, dict):
        paragraphs = _as_string_array(json_val.get("paragraphs"))
        sections = json_val.get("sections")
        if not isinstance(sections, list) or not sections:
            sections = None
        if not paragraphs and sections:
            paragraphs = [
                b.get("text")
                for b in sections
                if isinstance(b, dict) and b.get("type") == "p" and isinstance(b.get("text"), str)
            ]
        out: dict[str, Any] = {"paragraphs": paragraphs}
        if sections:
            out["sections"] = sections
        for key in ("faq", "links"):
            val = json_val.get(key)
            if isinstance(val, list) and val:
                out[key] = val
        for key in ("sourceNote", "author"):
            val = json_val.get(key)
            if isinstance(val, str) and val.strip():
                out[key] = val
        return out
    return {"paragraphs": []}


def row_to_article(row: LearnArticle) -> dict[str, Any] | None:
    title: dict[str, str] = {}
    summary: dict[str, str] = {}
    paragraphs: dict[str, list[str]] = {}
    sections: dict[str, Any] = {}
    faq: dict[str, Any] = {}
    links: dict[str, Any] = {}
    source_note: dict[str, str] = {}
    author: str | None = None

    for loc in row.locales:
        body = _read_body(loc.paragraphs)
        title[loc.locale] = loc.title
        summary[loc.locale] = loc.summary
        paragraphs[loc.locale] = body.get("paragraphs") or []
        if body.get("sections"):
            sections[loc.locale] = body["sections"]
        if body.get("faq"):
            faq[loc.locale] = body["faq"]
        if body.get("links"):
            links[loc.locale] = body["links"]
        if body.get("sourceNote"):
            source_note[loc.locale] = body["sourceNote"]
        if not author and body.get("author"):
            author = body["author"]

    if not title.get("zh-CN") or not title.get("en"):
        return None
    if not summary.get("zh-CN") or not summary.get("en"):
        return None
    if not paragraphs.get("zh-CN") or not paragraphs.get("en"):
        return None

    article: dict[str, Any] = {
        "slug": row.slug,
        "category": row.category,
        "title": title,
        "summary": summary,
        "paragraphs": paragraphs,
    }
    if row.ctaHref:
        article["ctaHref"] = row.ctaHref
    if sections:
        article["sections"] = sections
    if faq:
        article["faq"] = faq
    if links:
        article["links"] = links
    if source_note:
        article["sourceNote"] = source_note
    if author:
        article["author"] = author
    if row.publishedAt:
        article["publishedAt"] = row.publishedAt.date().isoformat()
    if row.updatedAt:
        article["updatedAt"] = row.updatedAt.date().isoformat()
    return article


def write_learn_snapshot(articles: list[dict[str, Any]]) -> None:
    root = learn_data_dir()
    by_slug = root / "by-slug"
    by_slug.mkdir(parents=True, exist_ok=True)

    index = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "articles": [
            {
                "slug": a["slug"],
                "category": a["category"],
                "ctaHref": a.get("ctaHref"),
                "title": a["title"],
                "summary": a["summary"],
            }
            for a in articles
        ],
    }
    (root / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    keep = {a["slug"] for a in articles}
    for a in articles:
        (by_slug / f"{a['slug']}.json").write_text(
            json.dumps(a, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )

    try:
        for name in os.listdir(by_slug):
            if not name.endswith(".json"):
                continue
            slug = name[: -len(".json")]
            if slug not in keep:
                (by_slug / name).unlink(missing_ok=True)
    except OSError:
        pass


async def rebuild_learn_snapshot(db: AsyncSession) -> int:
    res = await db.execute(
        select(LearnArticle)
        .where(LearnArticle.status == "published")
        .options(selectinload(LearnArticle.locales))
        .order_by(
            LearnArticle.sortOrder.asc(),
            LearnArticle.publishedAt.desc().nulls_last(),
            LearnArticle.slug.asc(),
        )
        .limit(5000)
    )
    rows = list(res.scalars().unique().all())
    articles: list[dict[str, Any]] = []
    for row in rows:
        mapped = row_to_article(row)
        if mapped:
            articles.append(mapped)
    write_learn_snapshot(articles)
    return len(articles)
