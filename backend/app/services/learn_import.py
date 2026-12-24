"""Learn article import (parity with src/lib/learn/import-articles.ts)."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.ids import new_id
from app.models.learn import LearnArticle, LearnArticleLocale
from app.services.learn_snapshot import rebuild_learn_snapshot

LEARN_CATEGORIES = frozenset({"basics", "tools", "mindset", "reading"})
LOCALES = ("zh-CN", "en", "zh-TW")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def _non_empty(s: Any) -> bool:
    return isinstance(s, str) and bool(s.strip())


def _locale_bundle_ok(
    title: dict[str, str],
    summary: dict[str, str],
    paragraphs: dict[str, list[str]],
    locale: str,
) -> bool:
    paras = paragraphs.get(locale)
    return (
        _non_empty(title.get(locale))
        and _non_empty(summary.get(locale))
        and isinstance(paras, list)
        and len(paras) > 0
        and all(_non_empty(p) for p in paras)
    )


def encode_body(item: dict[str, Any], locale: str) -> Any:
    plain = item.get("paragraphs", {}).get(locale) or []
    sections = (item.get("sections") or {}).get(locale)
    faq = (item.get("faq") or {}).get(locale)
    links = (item.get("links") or {}).get(locale)
    source_note = (item.get("sourceNote") or {}).get(locale)
    author = item.get("author")

    if not sections and not faq and not links and not source_note:
        return plain

    body: dict[str, Any] = {"v": 2, "paragraphs": plain}
    if sections:
        body["sections"] = sections
    if faq:
        body["faq"] = faq
    if links:
        body["links"] = links
    if source_note:
        body["sourceNote"] = source_note
    if author:
        body["author"] = author
    return body


def validate_learn_import(item: dict[str, Any]) -> str | None:
    slug = item.get("slug")
    if not _non_empty(slug) or not SLUG_RE.match(str(slug)):
        return f"invalid slug: {slug}"
    category = item.get("category")
    if category not in LEARN_CATEGORIES:
        return f"invalid category: {category}"
    status = item.get("status") or "draft"
    if status not in {"draft", "published"}:
        return f"invalid status: {status}"
    title = item.get("title") or {}
    summary = item.get("summary") or {}
    paragraphs = item.get("paragraphs") or {}
    if not _locale_bundle_ok(title, summary, paragraphs, "zh-CN"):
        return f"{slug}: zh-CN title/summary/paragraphs required"
    if status == "published":
        if not _locale_bundle_ok(title, summary, paragraphs, "en"):
            return f"{slug}: en title/summary/paragraphs required to publish"
    return None


async def upsert_learn_articles(
    db: AsyncSession, items: list[dict[str, Any]]
) -> dict[str, Any]:
    errors: list[str] = []
    upserted = 0
    published = 0

    for item in items:
        err = validate_learn_import(item)
        if err:
            errors.append(err)
            continue

        status = item.get("status") or "draft"
        slug = str(item["slug"])
        res = await db.execute(
            select(LearnArticle)
            .where(LearnArticle.slug == slug)
            .options(selectinload(LearnArticle.locales))
        )
        article = res.scalar_one_or_none()
        now = datetime.now(timezone.utc)
        cta = (item.get("ctaHref") or "").strip() or None
        sort_order = int(item.get("sortOrder") or 0)

        if article:
            if status == "published":
                published_at = article.publishedAt or now
            else:
                published_at = None
            article.category = str(item["category"])
            article.ctaHref = cta
            article.status = status
            article.sortOrder = sort_order
            article.publishedAt = published_at
            article.updatedAt = now
        else:
            article = LearnArticle(
                id=new_id(),
                slug=slug,
                category=str(item["category"]),
                ctaHref=cta,
                status=status,
                sortOrder=sort_order,
                publishedAt=now if status == "published" else None,
            )
            db.add(article)
            await db.flush()

        title = item.get("title") or {}
        summary = item.get("summary") or {}
        paragraphs = item.get("paragraphs") or {}

        for locale in LOCALES:
            if not _locale_bundle_ok(title, summary, paragraphs, locale):
                if locale == "zh-TW":
                    continue
                if locale == "en" and status == "draft":
                    continue
            if not _non_empty(title.get(locale)):
                continue

            loc_res = await db.execute(
                select(LearnArticleLocale).where(
                    LearnArticleLocale.articleId == article.id,
                    LearnArticleLocale.locale == locale,
                )
            )
            loc_row = loc_res.scalar_one_or_none()
            body = encode_body(item, locale)
            if loc_row:
                loc_row.title = str(title[locale]).strip()
                loc_row.summary = str(summary[locale]).strip()
                loc_row.paragraphs = body
            else:
                db.add(
                    LearnArticleLocale(
                        id=new_id(),
                        articleId=article.id,
                        locale=locale,
                        title=str(title[locale]).strip(),
                        summary=str(summary[locale]).strip(),
                        paragraphs=body,
                    )
                )

        upserted += 1
        if status == "published":
            published += 1

    snapshot_count = 0
    if upserted > 0:
        await db.flush()
        snapshot_count = await rebuild_learn_snapshot(db)

    await db.commit()
    return {
        "upserted": upserted,
        "published": published,
        "errors": errors,
        "snapshotCount": snapshot_count,
    }
