"""VAPID config for Web Push (parity with src/lib/push/vapid.ts)."""

from __future__ import annotations

import os
import re


def get_vapid_public_key() -> str | None:
    key = (
        (os.environ.get("NEXT_PUBLIC_VAPID_PUBLIC_KEY") or "").strip()
        or (os.environ.get("VAPID_PUBLIC_KEY") or "").strip()
    )
    return key or None


def get_vapid_private_key() -> str | None:
    key = (os.environ.get("VAPID_PRIVATE_KEY") or "").strip()
    return key or None


def get_vapid_subject() -> str:
    sub = (os.environ.get("VAPID_SUBJECT") or "").strip()
    if sub:
        return sub
    from_addr = (os.environ.get("EMAIL_FROM") or "").strip()
    if "@" in from_addr:
        m = re.search(r"[\w.+-]+@[\w.-]+", from_addr)
        if m:
            return f"mailto:{m.group(0)}"
    return "mailto:support@example.com"


def is_push_configured() -> bool:
    return bool(get_vapid_public_key() and get_vapid_private_key())
