"""Stripe checkout / portal / events + webhook."""

from __future__ import annotations

import logging
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, get_optional_user, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.models.user import User
from app.services.conversion_events import CLIENT_ALLOWED, is_conversion_event, track_conversion_event
from app.services.stripe_client import (
    app_origin,
    construct_event,
    get_stripe,
    is_stripe_configured,
    stripe_price_ids,
    webhook_secret,
)
from app.services.stripe_webhook import claim_webhook_event, handle_stripe_event

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/billing", dependencies=[Depends(enforce_rate_limit)])
# Stripe retries must not hit per-IP rate limits.
webhook_router = APIRouter(prefix="/billing")


class CheckoutBody(BaseModel):
    interval: Literal["monthly", "yearly"] = "monthly"
    locale: str | None = Field(default=None, max_length=12)


class PortalBody(BaseModel):
    locale: str | None = Field(default=None, max_length=12)


class EventBody(BaseModel):
    event: str = Field(min_length=1, max_length=64)
    meta: dict[str, Any] | None = None


def _locale_prefix(locale: str | None) -> str:
    if locale and locale != "en":
        return f"/{locale}"
    return ""


@router.post("/checkout")
async def checkout(
    body: CheckoutBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if not is_stripe_configured():
        raise AppError(
            "Stripe is not configured",
            code="STRIPE_NOT_CONFIGURED",
            status_code=503,
            details={"hint": "Use a redeem code in Settings, or configure STRIPE_* env vars."},
        )
    stripe = get_stripe()
    if not stripe:
        raise AppError("Stripe unavailable", code="STRIPE_UNAVAILABLE", status_code=503)

    prices = stripe_price_ids()
    price_id = (
        prices["yearly"]
        if body.interval == "yearly" and prices["yearly"]
        else prices["monthly"]
    )
    if not price_id:
        raise AppError("Price not configured", code="STRIPE_PRICE_MISSING", status_code=503)

    if not user.email:
        raise AppError("Unauthorized", code="UNAUTHORIZED", status_code=401)

    customer_id = user.stripeCustomerId
    if not customer_id:
        customer = stripe.Customer.create(
            email=user.email,
            metadata={"userId": user.id},
        )
        customer_id = customer.id
        user.stripeCustomerId = customer_id
        await db.flush()

    prefix = _locale_prefix(body.locale)
    origin = app_origin()
    session = stripe.checkout.Session.create(
        mode="subscription",
        customer=customer_id,
        line_items=[{"price": price_id, "quantity": 1}],
        success_url=f"{origin}{prefix}/settings?billing=success",
        cancel_url=f"{origin}{prefix}/pricing?billing=cancel",
        client_reference_id=user.id,
        metadata={"userId": user.id},
        subscription_data={"metadata": {"userId": user.id}},
    )
    await track_conversion_event(
        db,
        "checkout_start",
        user_id=user.id,
        meta={"interval": body.interval},
    )
    await db.commit()
    return {"url": session.url}


@router.post("/portal")
async def portal(
    body: PortalBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    _ = db
    if not is_stripe_configured():
        raise AppError(
            "Stripe is not configured",
            code="STRIPE_NOT_CONFIGURED",
            status_code=503,
        )
    stripe = get_stripe()
    if not stripe:
        raise AppError("Stripe unavailable", code="STRIPE_UNAVAILABLE", status_code=503)
    if not user.stripeCustomerId:
        raise AppError("No billing customer", code="NO_CUSTOMER", status_code=400)

    prefix = _locale_prefix(body.locale)
    portal_session = stripe.billing_portal.Session.create(
        customer=user.stripeCustomerId,
        return_url=f"{app_origin()}{prefix}/settings",
    )
    return {"url": portal_session.url}


@router.post("/events")
async def post_event(
    body: EventBody,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> dict:
    if not is_conversion_event(body.event) or body.event not in CLIENT_ALLOWED:
        raise AppError("Invalid event", code="INVALID_EVENT", status_code=400)
    await track_conversion_event(
        db,
        body.event,
        user_id=user.id if user else None,
        meta=body.meta,
        commit=True,
    )
    return {"ok": True}


@webhook_router.post("/webhook")
async def stripe_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict:
    if not get_stripe() or not webhook_secret():
        raise AppError("Webhook not configured", code="WEBHOOK_NOT_CONFIGURED", status_code=503)

    raw = await request.body()
    sig = request.headers.get("stripe-signature")
    if not sig:
        raise AppError("Missing signature", code="MISSING_SIGNATURE", status_code=400)

    try:
        event = construct_event(raw, sig)
    except Exception as exc:
        logger.warning("[billing] webhook signature failed: %s", exc)
        raise AppError("Invalid signature", code="INVALID_SIGNATURE", status_code=400) from exc

    event_id = str(getattr(event, "id", "") or "")
    event_type = str(getattr(event, "type", "") or "")
    if not event_id:
        raise AppError("Invalid event", code="INVALID_EVENT", status_code=400)

    claimed = await claim_webhook_event(db, event_id, event_type)
    if not claimed:
        return {"received": True, "duplicate": True}

    try:
        await handle_stripe_event(db, event)
        await db.commit()
    except Exception as exc:
        logger.exception("[billing] webhook handler failed: %s", event_type)
        await db.rollback()
        raise AppError("Handler failed", code="WEBHOOK_HANDLER", status_code=500) from exc

    return {"received": True}
