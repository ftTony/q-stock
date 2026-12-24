"""Stripe webhook idempotency + period expiry helpers (no live Stripe)."""

from __future__ import annotations

from datetime import datetime, timezone
from types import SimpleNamespace

from app.services.stripe_webhook import period_end_to_expiry


def test_period_end_from_subscription_root() -> None:
    sub = SimpleNamespace(
        current_period_end=1_700_000_000,
        items=None,
        ended_at=None,
    )
    exp = period_end_to_expiry(sub)
    assert exp == datetime.fromtimestamp(1_700_000_000, tz=timezone.utc)


def test_period_end_from_first_item() -> None:
    sub = SimpleNamespace(
        current_period_end=None,
        items=SimpleNamespace(
            data=[SimpleNamespace(current_period_end=1_700_000_100)]
        ),
        ended_at=None,
    )
    exp = period_end_to_expiry(sub)
    assert exp == datetime.fromtimestamp(1_700_000_100, tz=timezone.utc)


def test_conversion_event_allowlist() -> None:
    from app.services.conversion_events import CLIENT_ALLOWED, is_conversion_event

    assert is_conversion_event("checkout_start")
    assert "click_upgrade" in CLIENT_ALLOWED
    assert not is_conversion_event("not_a_real_event")


def test_push_vapid_configured_false_without_keys(monkeypatch) -> None:
    from app.services import push_vapid

    monkeypatch.delenv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", raising=False)
    monkeypatch.delenv("VAPID_PUBLIC_KEY", raising=False)
    monkeypatch.delenv("VAPID_PRIVATE_KEY", raising=False)
    assert push_vapid.is_push_configured() is False


def test_push_vapid_configured_true(monkeypatch) -> None:
    from app.services import push_vapid

    monkeypatch.setenv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "pub")
    monkeypatch.setenv("VAPID_PRIVATE_KEY", "priv")
    assert push_vapid.is_push_configured() is True


def test_broker_pkce_pair_shapes() -> None:
    from app.services.broker_oauth import create_oauth_state, create_pkce_pair

    verifier, challenge = create_pkce_pair()
    assert len(verifier) >= 40
    assert len(challenge) >= 40
    assert create_oauth_state()
