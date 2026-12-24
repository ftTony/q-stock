"""Funnel counters (parity with src/lib/billing/events.ts)."""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.ids import new_id
from app.models.billing_extra import ConversionEvent

logger = logging.getLogger(__name__)

CONVERSION_EVENTS = frozenset(
    {
        "register",
        "first_watchlist",
        "first_ai",
        "quota_exhausted",
        "click_invite",
        "click_byok",
        "click_upgrade",
        "checkout_start",
        "checkout_success",
        "redeem_success",
    }
)

CLIENT_ALLOWED = frozenset({"click_invite", "click_byok", "click_upgrade"})


def is_conversion_event(value: str) -> bool:
    return value in CONVERSION_EVENTS


async def track_conversion_event(
    db: AsyncSession,
    event: str,
    *,
    user_id: str | None = None,
    meta: dict[str, Any] | None = None,
    commit: bool = False,
) -> None:
    if not is_conversion_event(event):
        return
    try:
        db.add(
            ConversionEvent(
                id=new_id(),
                userId=user_id,
                event=event,
                meta=meta,
            )
        )
        if commit:
            await db.commit()
        else:
            await db.flush()
    except Exception:
        logger.exception("[billing] track_conversion_event failed: %s", event)
        if commit:
            await db.rollback()
