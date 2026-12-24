"""Broker OAuth start (JSON + cookie) and callback (redirect)."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, Query, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.core.ids import new_id
from app.core.secret_box import encrypt_json
from app.core.settings import get_settings
from app.models.user import User, UserMarketCredential
from app.services import broker_oauth as oauth

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/oauth", dependencies=[Depends(enforce_rate_limit)])

_LOCALES = frozenset(
    {
        "en",
        "zh-CN",
        "zh-TW",
        "zh-HK",
        "ja",
        "ko",
        "es",
        "pt-BR",
        "de",
        "fr",
    }
)


def _pick_locale(raw: str | None) -> str:
    if raw and raw in _LOCALES:
        return raw
    return "en"


def _cookie_secure() -> bool:
    return get_settings().cookie_secure


def _set_oauth_cookie(response: Response, name: str, value: str) -> None:
    response.set_cookie(
        key=name,
        value=value,
        httponly=True,
        secure=_cookie_secure(),
        samesite="lax",
        path="/",
        max_age=oauth.COOKIE_MAX_AGE,
    )


def _clear_oauth_cookie(response: Response, name: str) -> None:
    response.delete_cookie(key=name, path="/")


def _settings_redirect(locale: str, key: str, val: str, clear_cookie: str) -> RedirectResponse:
    base = get_settings().app_url.rstrip("/") or "http://localhost:3000"
    path = oauth.localized_settings_path(locale, key, val)
    res = RedirectResponse(f"{base}{path}", status_code=302)
    _clear_oauth_cookie(res, clear_cookie)
    return res


async def _upsert_bearer(
    db: AsyncSession,
    *,
    user_id: str,
    provider: str,
    payload: dict,
) -> None:
    encrypted = encrypt_json(payload)
    res = await db.execute(
        select(UserMarketCredential).where(
            UserMarketCredential.userId == user_id,
            UserMarketCredential.provider == provider,
        )
    )
    row = res.scalar_one_or_none()
    if row:
        row.payload = encrypted
    else:
        db.add(
            UserMarketCredential(
                id=new_id(),
                userId=user_id,
                provider=provider,
                payload=encrypted,
            )
        )
    user_res = await db.execute(select(User).where(User.id == user_id))
    user = user_res.scalar_one_or_none()
    if user:
        user.equityVendor = provider
    await db.commit()


@router.get("/longbridge/start")
async def longbridge_start(
    response: Response,
    locale: str | None = Query(default=None),
    user: User = Depends(require_user),
) -> dict:
    loc = _pick_locale(locale)
    client_id = oauth.longbridge_client_id()
    if not client_id:
        raise AppError(
            "Longbridge OAuth not configured",
            code="OAUTH_UNAVAILABLE",
            status_code=503,
        )
    verifier, challenge = oauth.create_pkce_pair()
    state = oauth.create_oauth_state()
    session = {
        "state": state,
        "codeVerifier": verifier,
        "userId": user.id,
        "locale": loc,
    }
    try:
        cookie_val = oauth.encrypt_oauth_session(session)
    except Exception as exc:
        raise AppError("Encryption failed", code="ENCRYPTION", status_code=503) from exc

    redirect_uri = oauth.longbridge_redirect_uri()
    url = oauth.build_longbridge_authorize_url(
        client_id=client_id,
        redirect_uri=redirect_uri,
        state=state,
        code_challenge=challenge,
    )
    _set_oauth_cookie(response, oauth.LB_COOKIE, cookie_val)
    return {"url": url}


@router.get("/longbridge/callback")
async def longbridge_callback(
    request: Request,
    db: AsyncSession = Depends(get_db),
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    cookie_raw = request.cookies.get(oauth.LB_COOKIE)
    session = oauth.decrypt_oauth_session(cookie_raw) if cookie_raw else None
    locale = str((session or {}).get("locale") or "en")

    if error:
        return _settings_redirect(locale, "longbridge", "denied", oauth.LB_COOKIE)
    if not code or not state or not session:
        return _settings_redirect(locale, "longbridge", "error", oauth.LB_COOKIE)
    if state != session.get("state"):
        return _settings_redirect(locale, "longbridge", "error", oauth.LB_COOKIE)

    client_id = oauth.longbridge_client_id()
    if not client_id:
        return _settings_redirect(locale, "longbridge", "oauth_unavailable", oauth.LB_COOKIE)

    user_id = str(session.get("userId") or "")
    if not user_id:
        return _settings_redirect(locale, "longbridge", "need_login", oauth.LB_COOKIE)

    try:
        tokens = await oauth.exchange_longbridge_code(
            code=code.strip(),
            code_verifier=str(session.get("codeVerifier") or ""),
            client_id=client_id,
            redirect_uri=oauth.longbridge_redirect_uri(),
        )
        payload = {
            "mode": "bearer",
            "accessToken": tokens["accessToken"],
            "refreshToken": tokens.get("refreshToken"),
            "expiresAt": oauth.expires_at_ms(tokens.get("expiresIn")),
        }
        await _upsert_bearer(db, user_id=user_id, provider="longbridge", payload=payload)
        return _settings_redirect(locale, "longbridge", "connected", oauth.LB_COOKIE)
    except Exception as exc:
        logger.warning("[longbridge-oauth] callback failed: %s", exc)
        return _settings_redirect(locale, "longbridge", "error", oauth.LB_COOKIE)


@router.get("/futu/start")
async def futu_start(
    response: Response,
    locale: str | None = Query(default=None),
    user: User = Depends(require_user),
) -> dict:
    loc = _pick_locale(locale)
    client_id = oauth.futu_client_id()
    if not client_id:
        raise AppError("Futu OAuth not configured", code="OAUTH_UNAVAILABLE", status_code=503)
    verifier, challenge = oauth.create_pkce_pair()
    state = oauth.create_oauth_state()
    session = {
        "state": state,
        "codeVerifier": verifier,
        "userId": user.id,
        "locale": loc,
    }
    try:
        cookie_val = oauth.encrypt_oauth_session(session)
    except Exception as exc:
        raise AppError("Encryption failed", code="ENCRYPTION", status_code=503) from exc

    url = oauth.build_futu_authorize_url(
        client_id=client_id,
        redirect_uri=oauth.futu_redirect_uri(),
        state=state,
        code_challenge=challenge,
    )
    _set_oauth_cookie(response, oauth.FUTU_COOKIE, cookie_val)
    return {"url": url}


@router.get("/futu/callback")
async def futu_callback(
    request: Request,
    db: AsyncSession = Depends(get_db),
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    cookie_raw = request.cookies.get(oauth.FUTU_COOKIE)
    session = oauth.decrypt_oauth_session(cookie_raw) if cookie_raw else None
    locale = str((session or {}).get("locale") or "en")

    if error:
        return _settings_redirect(locale, "futu", "denied", oauth.FUTU_COOKIE)
    if not code or not state or not session:
        return _settings_redirect(locale, "futu", "error", oauth.FUTU_COOKIE)
    if state != session.get("state"):
        return _settings_redirect(locale, "futu", "error", oauth.FUTU_COOKIE)

    client_id = oauth.futu_client_id()
    if not client_id:
        return _settings_redirect(locale, "futu", "oauth_unavailable", oauth.FUTU_COOKIE)

    user_id = str(session.get("userId") or "")
    if not user_id:
        return _settings_redirect(locale, "futu", "need_login", oauth.FUTU_COOKIE)

    try:
        tokens = await oauth.exchange_futu_code(
            code=code.strip(),
            code_verifier=str(session.get("codeVerifier") or ""),
            client_id=client_id,
            redirect_uri=oauth.futu_redirect_uri(),
        )
        payload = {
            "mode": "bearer",
            "accessToken": tokens["accessToken"],
            "refreshToken": tokens.get("refreshToken"),
            "expiresAt": oauth.expires_at_ms(tokens.get("expiresIn")),
        }
        await _upsert_bearer(db, user_id=user_id, provider="futu", payload=payload)
        return _settings_redirect(locale, "futu", "connected", oauth.FUTU_COOKIE)
    except Exception as exc:
        logger.warning("[futu-oauth] callback failed: %s", exc)
        return _settings_redirect(locale, "futu", "error", oauth.FUTU_COOKIE)
