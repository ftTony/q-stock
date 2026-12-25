"""Send Web Push to a user's stored subscriptions (parity with src/lib/push/send.ts)."""

from __future__ import annotations

import json
import logging
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.push import PushSubscription
from app.services.push_vapid import (
    get_vapid_private_key,
    get_vapid_public_key,
    get_vapid_subject,
    is_push_configured,
)

log = logging.getLogger(__name__)


def _status_code(exc: BaseException) -> int | None:
    code = getattr(exc, "response", None)
    if code is not None:
        sc = getattr(code, "status_code", None)
        if sc is not None:
            try:
                return int(sc)
            except (TypeError, ValueError):
                pass
    sc = getattr(exc, "status_code", None)
    try:
        return int(sc) if sc is not None else None
    except (TypeError, ValueError):
        return None


async def send_push_to_user(
    db: AsyncSession,
    user_id: str,
    *,
    title: str,
    body: str,
    url: str = "/watchlist",
) -> dict[str, int]:
    if not is_push_configured():
        return {"sent": 0, "pruned": 0}

    res = await db.execute(
        select(PushSubscription)
        .where(PushSubscription.userId == user_id)
        .limit(10)
    )
    subs = list(res.scalars().all())
    if not subs:
        return {"sent": 0, "pruned": 0}

    try:
        from pywebpush import webpush
    except ImportError:
        log.error("[push] pywebpush not installed")
        return {"sent": 0, "pruned": 0}

    payload = json.dumps(
        {"title": title, "body": body, "url": url},
        ensure_ascii=False,
    )
    private_key = get_vapid_private_key() or ""
    public_key = get_vapid_public_key() or ""
    vapid_claims = {"sub": get_vapid_subject()}

    sent = 0
    pruned = 0
    for sub in subs:
        subscription_info: dict[str, Any] = {
            "endpoint": sub.endpoint,
            "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
        }
        try:
            webpush(
                subscription_info=subscription_info,
                data=payload,
                vapid_private_key=private_key,
                vapid_claims=vapid_claims,
                vapid_public_key=public_key,
                ttl=60 * 60 * 12,
            )
            sent += 1
        except Exception as exc:  # noqa: BLE001
            code = _status_code(exc)
            if code in {404, 410}:
                await db.delete(sub)
                pruned += 1
            else:
                log.warning("[push] send failed %s: %s", sub.id, exc)

    if pruned:
        await db.commit()
    return {"sent": sent, "pruned": pruned}
