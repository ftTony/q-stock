"""Minimal Longbridge OpenAPI signed / bearer GET (parity with longbridge-http.ts)."""

from __future__ import annotations

import hashlib
import hmac
import time
from typing import Any
from urllib.parse import quote

import httpx

from app.services.broker_oauth import longbridge_http_url
from app.services.market.creds_resolve import resolve_longbridge_creds


def has_longbridge_http_creds(store: dict[str, Any] | None = None) -> bool:
    return resolve_longbridge_creds(store) is not None


def _hmac_hex(secret: str, payload: str) -> str:
    return hmac.new(
        secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def _sha1_hex(s: str) -> str:
    return hashlib.sha1(s.encode("utf-8")).hexdigest()


def _build_query(params: dict[str, str | int | None]) -> str:
    parts: list[str] = []
    for k, v in params.items():
        if v is None or v == "":
            continue
        parts.append(f"{quote(str(k), safe='')}={quote(str(v), safe='')}")
    return "&".join(parts)


def _sign_get(
    path: str,
    query: str,
    ts: str,
    key: str,
    secret: str,
    token: str,
) -> str:
    signed_headers = "authorization;x-api-key;x-timestamp"
    header_vals = (
        f"authorization:{token}\n"
        f"x-api-key:{key}\n"
        f"x-timestamp:{ts}\n"
    )
    canonical = f"GET|{path}|{query}|{header_vals}|{signed_headers}|"
    return (
        f"HMAC-SHA256 SignedHeaders={signed_headers}, "
        f"Signature={_hmac_hex(secret, f'HMAC-SHA256|{_sha1_hex(canonical)}')}"
    )


async def longbridge_http_get(
    path: str,
    params: dict[str, str | int | None] | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> Any:
    creds = resolve_longbridge_creds(store)
    if not creds:
        raise RuntimeError("Longbridge credentials not configured")

    query = _build_query(params or {})
    host = longbridge_http_url()
    url = f"{host}{path}" + (f"?{query}" if query else "")

    if creds.get("mode") == "bearer":
        headers = {"Authorization": f"Bearer {creds['accessToken']}"}
    else:
        key = str(creds["appKey"])
        secret = str(creds["appSecret"])
        token = str(creds["accessToken"])
        ts = str(int(time.time()))
        signature = _sign_get(path, query, ts, key, secret, token)
        headers = {
            "X-Api-Key": key,
            "Authorization": token,
            "X-Timestamp": ts,
            "X-Api-Signature": signature,
        }

    async with httpx.AsyncClient(trust_env=False, timeout=20.0) as client:
        res = await client.get(url, headers=headers)
    if not res.is_success:
        raise RuntimeError(f"Longbridge HTTP {res.status_code} {path}")
    return res.json()
