"""Stripe webhook handlers + event-id idempotency."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.billing_extra import StripeWebhookEvent
from app.models.user import User
from app.services.billing_redeem import grant_pro_plan, revoke_pro_plan
from app.services.conversion_events import track_conversion_event
from app.services.stripe_client import get_stripe

logger = logging.getLogger(__name__)


async def claim_webhook_event(db: AsyncSession, event_id: str, event_type: str) -> bool:
    """Return True if this is the first time we see event_id."""
    existing = await db.execute(
        select(StripeWebhookEvent.id).where(StripeWebhookEvent.id == event_id)
    )
    if existing.scalar_one_or_none():
        return False
    try:
        async with db.begin_nested():
            db.add(StripeWebhookEvent(id=event_id, eventType=event_type))
            await db.flush()
        return True
    except IntegrityError:
        return False


async def resolve_user_id(
    db: AsyncSession,
    customer_id: str | None,
    metadata_user_id: str | None,
) -> str | None:
    if metadata_user_id:
        return metadata_user_id
    if not customer_id:
        return None
    res = await db.execute(select(User).where(User.stripeCustomerId == customer_id))
    user = res.scalar_one_or_none()
    return user.id if user else None


def period_end_to_expiry(sub: Any) -> datetime:
    end = getattr(sub, "current_period_end", None)
    if end is None:
        items = getattr(sub, "items", None)
        data = getattr(items, "data", None) if items else None
        if data and len(data) > 0:
            end = getattr(data[0], "current_period_end", None)
    if end is None:
        end = getattr(sub, "ended_at", None)
    if isinstance(end, (int, float)):
        return datetime.fromtimestamp(end, tz=timezone.utc)
    return datetime.now(timezone.utc).replace(microsecond=0) + timedelta(days=30)


async def _load_user(db: AsyncSession, user_id: str) -> User | None:
    res = await db.execute(select(User).where(User.id == user_id))
    return res.scalar_one_or_none()


async def handle_stripe_event(db: AsyncSession, event: Any) -> None:
    etype = str(getattr(event, "type", "") or "")
    data_object = event.data.object
    stripe = get_stripe()

    if etype == "checkout.session.completed":
        if getattr(data_object, "mode", None) != "subscription":
            return
        customer = getattr(data_object, "customer", None)
        customer_id = customer if isinstance(customer, str) else None
        meta = getattr(data_object, "metadata", None) or {}
        meta_uid = meta.get("userId") if isinstance(meta, dict) else None
        cref = getattr(data_object, "client_reference_id", None)
        user_id = await resolve_user_id(db, customer_id, meta_uid or cref)
        if not user_id:
            return
        user = await _load_user(db, user_id)
        if not user:
            return
        sub_raw = getattr(data_object, "subscription", None)
        sub_id = sub_raw if isinstance(sub_raw, str) else getattr(sub_raw, "id", None)
        if sub_id and stripe:
            sub = stripe.Subscription.retrieve(sub_id)
            expiry = period_end_to_expiry(sub)
            days = max(
                1,
                int((expiry - datetime.now(timezone.utc)).total_seconds() // 86400) + 1,
            )
            await grant_pro_plan(
                db,
                user,
                days=days,
                expires_at=expiry,
                source="stripe_checkout",
                note=sub_id,
                stripe_customer_id=customer_id,
                stripe_subscription_id=sub_id,
            )
        else:
            await grant_pro_plan(
                db,
                user,
                days=31,
                source="stripe_checkout",
                stripe_customer_id=customer_id,
            )
        await track_conversion_event(db, "checkout_success", user_id=user_id)
        return

    if etype == "customer.subscription.updated":
        customer = getattr(data_object, "customer", None)
        customer_id = customer if isinstance(customer, str) else None
        meta = getattr(data_object, "metadata", None) or {}
        meta_uid = meta.get("userId") if isinstance(meta, dict) else None
        user_id = await resolve_user_id(db, customer_id, meta_uid)
        if not user_id:
            return
        user = await _load_user(db, user_id)
        if not user:
            return
        status = getattr(data_object, "status", "")
        if status in {"active", "trialing"}:
            expiry = period_end_to_expiry(data_object)
            days = max(
                1,
                int((expiry - datetime.now(timezone.utc)).total_seconds() // 86400) + 1,
            )
            await grant_pro_plan(
                db,
                user,
                days=days,
                expires_at=expiry,
                source="stripe_subscription_updated",
                note=getattr(data_object, "id", None),
                stripe_subscription_id=getattr(data_object, "id", None),
                stripe_customer_id=customer_id,
            )
        elif status in {"canceled", "unpaid", "incomplete_expired"}:
            await revoke_pro_plan(
                db,
                user,
                source="stripe_subscription_ended",
                note=status,
            )
        return

    if etype == "customer.subscription.deleted":
        customer = getattr(data_object, "customer", None)
        customer_id = customer if isinstance(customer, str) else None
        meta = getattr(data_object, "metadata", None) or {}
        meta_uid = meta.get("userId") if isinstance(meta, dict) else None
        user_id = await resolve_user_id(db, customer_id, meta_uid)
        if not user_id:
            return
        user = await _load_user(db, user_id)
        if not user:
            return
        await revoke_pro_plan(
            db,
            user,
            source="stripe_subscription_deleted",
            note=getattr(data_object, "id", None),
        )
