"""grant_pro_plan / revoke_pro_plan Stripe field behaviour (in-memory user)."""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock

from app.services.billing_redeem import grant_pro_plan, revoke_pro_plan


class _FakeUser:
    def __init__(self) -> None:
        self.id = "u1"
        self.plan = "free"
        self.planExpiresAt = None
        self.stripeCustomerId = None
        self.stripeSubscriptionId = None


def test_grant_with_explicit_expires_and_stripe_ids() -> None:
    user = _FakeUser()
    db = MagicMock()
    db.add = MagicMock()
    db.flush = AsyncMock()
    expiry = datetime.now(timezone.utc) + timedelta(days=10)

    async def _run() -> datetime | None:
        return await grant_pro_plan(
            db,
            user,  # type: ignore[arg-type]
            days=31,
            source="stripe_checkout",
            expires_at=expiry,
            stripe_customer_id="cus_1",
            stripe_subscription_id="sub_1",
            note="sub_1",
        )

    result = asyncio.run(_run())
    assert user.plan == "pro"
    assert user.planExpiresAt == expiry
    assert user.stripeCustomerId == "cus_1"
    assert user.stripeSubscriptionId == "sub_1"
    assert result == expiry
    db.add.assert_called_once()
    db.flush.assert_awaited()


def test_revoke_clears_subscription() -> None:
    user = _FakeUser()
    user.plan = "pro"
    user.stripeSubscriptionId = "sub_1"
    db = MagicMock()
    db.add = MagicMock()
    db.flush = AsyncMock()

    async def _run() -> None:
        await revoke_pro_plan(
            db,
            user,  # type: ignore[arg-type]
            source="stripe_subscription_deleted",
            note="sub_1",
        )

    asyncio.run(_run())
    assert user.plan == "free"
    assert user.stripeSubscriptionId is None
    assert user.planExpiresAt is not None
