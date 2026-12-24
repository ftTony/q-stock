"""Stripe SDK helpers (parity with src/lib/billing/stripe.ts)."""

from __future__ import annotations

import os
from functools import lru_cache
from typing import Any

import stripe


def is_stripe_configured() -> bool:
    return bool(
        (os.environ.get("STRIPE_SECRET_KEY") or "").strip()
        and (os.environ.get("STRIPE_PRICE_PRO_MONTHLY") or "").strip()
    )


def stripe_price_ids() -> dict[str, str]:
    return {
        "monthly": (os.environ.get("STRIPE_PRICE_PRO_MONTHLY") or "").strip(),
        "yearly": (os.environ.get("STRIPE_PRICE_PRO_YEARLY") or "").strip(),
    }


def app_origin() -> str:
    return (
        (os.environ.get("APP_URL") or "").strip().rstrip("/")
        or (os.environ.get("AUTH_URL") or "").strip().rstrip("/")
        or "http://localhost:3000"
    )


def webhook_secret() -> str:
    return (os.environ.get("STRIPE_WEBHOOK_SECRET") or "").strip()


@lru_cache(maxsize=1)
def _stripe_api_key() -> str:
    return (os.environ.get("STRIPE_SECRET_KEY") or "").strip()


def get_stripe() -> Any | None:
    key = _stripe_api_key()
    if not key:
        return None
    stripe.api_key = key
    return stripe


def construct_event(payload: bytes, sig_header: str) -> Any:
    secret = webhook_secret()
    if not secret:
        raise ValueError("STRIPE_WEBHOOK_SECRET missing")
    api = get_stripe()
    if not api:
        raise ValueError("Stripe unavailable")
    return api.Webhook.construct_event(payload, sig_header, secret)
