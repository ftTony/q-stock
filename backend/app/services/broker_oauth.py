"""Longbridge / Futu OAuth 2 + PKCE (parity with *-oauth.ts)."""

from __future__ import annotations

import base64
import hashlib
import os
import secrets
from typing import Any
from urllib.parse import urlencode

import httpx

from app.core.errors import AppError
from app.core.secret_box import decrypt_json, encrypt_json

LB_COOKIE = "q_lb_oauth"
FUTU_COOKIE = "q_futu_oauth"
COOKIE_MAX_AGE = 10 * 60
DEFAULT_LB_SCOPE = "3"


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def create_pkce_pair() -> tuple[str, str]:
    verifier = _b64url(secrets.token_bytes(32))
    challenge = _b64url(hashlib.sha256(verifier.encode("utf-8")).digest())
    return verifier, challenge


def create_oauth_state() -> str:
    return _b64url(secrets.token_bytes(24))


def _app_origin() -> str:
    return (
        (os.environ.get("APP_URL") or "").strip().rstrip("/")
        or (os.environ.get("AUTH_URL") or "").strip().rstrip("/")
        or (os.environ.get("NEXTAUTH_URL") or "").strip().rstrip("/")
        or "http://localhost:3000"
    )


def _normalize_origin(raw: str) -> str:
    raw = raw.strip()
    try:
        from urllib.parse import urlparse

        u = urlparse(raw)
        if u.scheme and u.netloc:
            return f"{u.scheme}://{u.netloc}"
    except Exception:
        pass
    return raw.rstrip("/")


def longbridge_http_url() -> str:
    explicit = (
        (os.environ.get("LONGBRIDGE_HTTP_URL") or "").strip()
        or (os.environ.get("LONGBRIDGE_HTTP_HOST") or "").strip()
        or (os.environ.get("LONGBRIDGE_OAUTH_HOST") or "").strip()
    )
    if explicit:
        return _normalize_origin(explicit)
    return "https://openapi.longbridge.com"


def longbridge_client_id() -> str | None:
    v = (os.environ.get("LONGBRIDGE_OAUTH_CLIENT_ID") or "").strip()
    return v or None


def longbridge_redirect_uri() -> str:
    explicit = (os.environ.get("LONGBRIDGE_OAUTH_REDIRECT_URI") or "").strip()
    if explicit:
        return explicit.rstrip("/")
    return f"{_app_origin()}/api/oauth/longbridge/callback"


def longbridge_scope() -> str:
    return (os.environ.get("LONGBRIDGE_OAUTH_SCOPE") or "").strip() or DEFAULT_LB_SCOPE


def build_longbridge_authorize_url(
    *,
    client_id: str,
    redirect_uri: str,
    state: str,
    code_challenge: str,
) -> str:
    q = urlencode(
        {
            "client_id": client_id,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "state": state,
            "scope": longbridge_scope(),
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
        }
    )
    return f"{longbridge_http_url()}/oauth2/authorize?{q}"


def futu_http_url() -> str:
    return (os.environ.get("FUTU_HTTP_URL") or "").strip() or "https://webapi.futunn.com"


def futu_client_id() -> str | None:
    v = (os.environ.get("FUTU_OAUTH_CLIENT_ID") or "").strip()
    return v or None


def futu_redirect_uri() -> str:
    explicit = (os.environ.get("FUTU_OAUTH_REDIRECT_URI") or "").strip()
    if explicit:
        return explicit.rstrip("/")
    return f"{_app_origin()}/api/oauth/futu/callback"


def build_futu_authorize_url(
    *,
    client_id: str,
    redirect_uri: str,
    state: str,
    code_challenge: str,
) -> str:
    q = urlencode(
        {
            "client_id": client_id,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
        }
    )
    return f"{futu_http_url()}/oauth2/authorize/confirm?{q}"


def encrypt_oauth_session(session: dict[str, Any]) -> str:
    return encrypt_json(session)


def decrypt_oauth_session(blob: str) -> dict[str, Any] | None:
    try:
        data = decrypt_json(blob)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


async def _post_token(token_url: str, body: dict[str, str]) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=20.0) as client:
        res = await client.post(
            token_url,
            data=body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
    text = res.text or ""
    try:
        json_body = res.json() if text else {}
    except Exception:
        json_body = {}
    if not isinstance(json_body, dict):
        json_body = {}
    if res.status_code >= 400:
        msg = str(
            json_body.get("error_description")
            or json_body.get("error")
            or text
        )[:200] or f"HTTP {res.status_code}"
        raise AppError(f"Token exchange failed: {msg}", code="OAUTH_TOKEN", status_code=502)
    access = str(json_body.get("access_token") or "").strip()
    if not access:
        raise AppError("Token response missing access_token", code="OAUTH_TOKEN", status_code=502)
    refresh = str(json_body.get("refresh_token") or "").strip() or None
    expires_raw = json_body.get("expires_in")
    try:
        expires_in = int(expires_raw) if expires_raw is not None else None
    except (TypeError, ValueError):
        expires_in = None
    return {
        "accessToken": access,
        "refreshToken": refresh,
        "expiresIn": expires_in if expires_in and expires_in > 0 else None,
    }


async def exchange_longbridge_code(
    *,
    code: str,
    code_verifier: str,
    client_id: str,
    redirect_uri: str,
) -> dict[str, Any]:
    return await _post_token(
        f"{longbridge_http_url()}/oauth2/token",
        {
            "grant_type": "authorization_code",
            "code": code,
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "code_verifier": code_verifier,
        },
    )


async def exchange_futu_code(
    *,
    code: str,
    code_verifier: str,
    client_id: str,
    redirect_uri: str,
) -> dict[str, Any]:
    return await _post_token(
        f"{futu_http_url()}/oauth2/token",
        {
            "grant_type": "authorization_code",
            "code": code,
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "code_verifier": code_verifier,
        },
    )


def expires_at_ms(expires_in: int | None) -> int | None:
    if expires_in is None or expires_in <= 0:
        return None
    import time

    return int(time.time() * 1000) + expires_in * 1000


def localized_settings_path(locale: str, query_key: str, query_val: str) -> str:
    """Relative path under app origin (defaultLocale=en → no prefix)."""
    loc = (locale or "en").strip() or "en"
    if loc == "en":
        return f"/settings?{query_key}={query_val}"
    return f"/{loc}/settings?{query_key}={query_val}"
