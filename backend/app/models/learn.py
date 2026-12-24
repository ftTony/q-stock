"""Learn CMS tables (Prisma LearnArticle / LearnArticleLocale)."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


class LearnArticle(Base):
    __tablename__ = "LearnArticle"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    slug: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String, nullable=False)
    ctaHref: Mapped[str | None] = mapped_column(String)
    status: Mapped[str] = mapped_column(String, default="draft")
    sortOrder: Mapped[int] = mapped_column(Integer, default=0)
    publishedAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updatedAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    locales: Mapped[list["LearnArticleLocale"]] = relationship(
        back_populates="article", cascade="all, delete-orphan"
    )


class LearnArticleLocale(Base):
    __tablename__ = "LearnArticleLocale"
    __table_args__ = (
        UniqueConstraint(
            "articleId", "locale", name="LearnArticleLocale_articleId_locale_key"
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    articleId: Mapped[str] = mapped_column(
        String, ForeignKey("LearnArticle.id", ondelete="CASCADE")
    )
    locale: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    summary: Mapped[str] = mapped_column(String, nullable=False)
    paragraphs: Mapped[object] = mapped_column(JSONB, nullable=False)

    article: Mapped[LearnArticle] = relationship(back_populates="locales")
