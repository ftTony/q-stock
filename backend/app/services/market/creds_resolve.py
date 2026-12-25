"""Resolve market credentials: platform env before user BYOK."""

from __future__ import annotations

import os
from typing import Any


def env_longbridge_creds() -> dict[str, Any] | None:
    app_key = os.environ.get("LONGBRIDGE_APP_KEY", "").strip()
    app_secret = os.environ.get("LONGBRIDGE_APP_SECRET", "").strip()
    access_token = os.environ.get("LONGBRIDGE_ACCESS_TOKEN", "").strip()
    if not app_key or not app_secret or not access_token:
        return None
    return {
        "mode": "appkey",
        "appKey": app_key,
        "appSecret": app_secret,
        "accessToken": access_token,
    }


def env_finnhub_key() -> str | None:
    key = os.environ.get("FINNHUB_API_KEY", "").strip()
    return key or None


def env_binance_creds() -> dict[str, Any] | None:
    api_key = os.environ.get("BINANCE_API_KEY", "").strip()
    if not api_key:
        # Public market data works without keys
        return {"apiKey": None, "apiSecret": None, "public": True}
    return {
        "apiKey": api_key,
        "apiSecret": os.environ.get("BINANCE_API_SECRET", "").strip() or None,
    }


def resolve_longbridge_creds(store: dict[str, Any] | None) -> dict[str, Any] | None:
    """Env platform keys first, then user BYOK (appkey preferred)."""
    env = env_longbridge_creds()
    if env:
        return env
    if not store:
        return None
    user = store.get("longbridge")
    if isinstance(user, dict) and user.get("mode") == "appkey":
        if user.get("appKey") and user.get("appSecret") and user.get("accessToken"):
            return user
    return None


def resolve_equity_vendor(store: dict[str, Any] | None) -> str:
    if store and store.get("equityVendor") in {"longbridge", "futu"}:
        return str(store["equityVendor"])
    return "longbridge"


def resolve_crypto_vendor(store: dict[str, Any] | None) -> str:
    if store and store.get("cryptoVendor") in {"binance", "okx"}:
        return str(store["cryptoVendor"])
    return "binance"


def env_okx_creds() -> dict[str, Any] | None:
    api_key = os.environ.get("OKX_API_KEY", "").strip()
    if not api_key:
        return None
    return {
        "apiKey": api_key,
        "apiSecret": os.environ.get("OKX_API_SECRET", "").strip() or None,
        "passphrase": os.environ.get("OKX_PASSPHRASE", "").strip() or None,
    }


def resolve_okx_creds(store: dict[str, Any] | None) -> dict[str, Any] | None:
    """Optional OKX key (public market data works without it). Env then BYOK."""
    env = env_okx_creds()
    if env:
        return env
    if store and isinstance(store.get("okx"), dict):
        user = store["okx"]
        key = str(user.get("apiKey") or "").strip()
        if key:
            return {
                "apiKey": key,
                "apiSecret": str(user.get("apiSecret") or "").strip() or None,
                "passphrase": str(user.get("passphrase") or "").strip() or None,
            }
    return None


def env_fuyao_api_key() -> str | None:
    from app.core.settings import get_settings

    key = (get_settings().fuyao_api_key or "").strip() or os.environ.get(
        "FUYAO_API_KEY", ""
    ).strip()
    return key or None


def resolve_fuyao_api_key(store: dict[str, Any] | None = None) -> str | None:
    """settings / FUYAO_API_KEY env, then user BYOK store['fuyao']['apiKey']."""
    from_env = env_fuyao_api_key()
    if from_env:
        return from_env
    if store and isinstance(store.get("fuyao"), dict):
        key = str(store["fuyao"].get("apiKey") or "").strip()
        if key:
            return key
    return None
