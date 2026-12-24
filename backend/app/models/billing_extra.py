"""Conversion funnel + Stripe webhook idempotency (Prisma parity)."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class ConversionEvent(Base):
    __tablename__ = "ConversionEvent"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    userId: Mapped[str | None] = mapped_column(
        String, ForeignKey("User.id", ondelete="SET NULL")
    )
    event: Mapped[str] = mapped_column(String, nullable=False)
    meta: Mapped[dict | None] = mapped_column(JSONB)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class StripeWebhookEvent(Base):
    """Processed Stripe event ids — unique so retries do not double-grant."""

    __tablename__ = "StripeWebhookEvent"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    eventType: Mapped[str] = mapped_column(String, nullable=False)
    createdAt: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
