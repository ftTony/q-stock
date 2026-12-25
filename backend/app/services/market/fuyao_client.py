"""Tonghuashun Fuyao (扶摇) A-share REST client."""

from __future__ import annotations

from typing import Any
from urllib.parse import urlencode

import httpx

from app.core.settings import get_settings
from app.services.market.creds_resolve import resolve_fuyao_api_key
from app.services.market.providers import ProviderError


def fuyao_base() -> str:
    base = (get_settings().fuyao_api_base or "https://fuyao.aicubes.cn").strip()
    return base.rstrip("/")


def has_fuyao_creds(store: dict[str, Any] | None = None) -> bool:
    return bool(resolve_fuyao_api_key(store))


def _api_key(store: dict[str, Any] | None = None) -> str:
    key = resolve_fuyao_api_key(store)
    if not key:
        raise ProviderError("Fuyao API key is not set", status=503)
    return key


async def fuyao_get(
    path: str,
    query: dict[str, str | int | None],
    *,
    store: dict[str, Any] | None = None,
) -> Any:
    params = {k: str(v) for k, v in query.items() if v is not None and v != ""}
    qs = urlencode(params)
    url = f"{fuyao_base()}{path}" + (f"?{qs}" if qs else "")
    headers = {"X-api-key": _api_key(store), "Accept": "application/json"}
    async with httpx.AsyncClient(trust_env=False, timeout=15.0) as client:
        res = await client.get(url, headers=headers)
    if res.status_code == 429:
        raise ProviderError("Fuyao rate limited (HTTP 429)")
    body = res.json()
    code = body.get("code")
    if code == 4001:
        raise ProviderError("Fuyao rate limited (code=4001)")
    if code == 2001:
        raise ProviderError("Fuyao auth failed (invalid X-api-key)", status=503)
    if code == 2003:
        raise ProviderError("Fuyao permission denied for this capability")
    if code != 0:
        raise ProviderError(f"Fuyao error code={code}: {body.get('message') or 'unknown'}")
    if body.get("data") is None:
        raise ProviderError("Fuyao returned empty data")
    return body["data"]


async def fuyao_snapshot(
    thscodes: list[str],
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not thscodes:
        return []
    data = await fuyao_get(
        "/api/a-share/prices/snapshot",
        {"thscodes": ",".join(thscodes)},
        store=store,
    )
    return list(data.get("item") or [])


async def fuyao_historical_daily(
    thscode: str,
    from_sec: int,
    to_sec: int,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    start = max(0, from_sec) * 1000
    end = max(start, to_sec * 1000)
    data = await fuyao_get(
        "/api/a-share/prices/historical",
        {
            "thscode": thscode,
            "interval": "1d",
            "start": start,
            "end": end,
            "adjust": "forward",
        },
        store=store,
    )
    return list(data.get("item") or [])


async def fuyao_search_tickers(
    q: str,
    limit: int = 20,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    data = await fuyao_get(
        "/api/meta/tickers/search",
        {"q": q, "asset_type": "a-share", "limit": limit},
        store=store,
    )
    return list(data.get("item") or [])


async def fuyao_index_snapshot(
    thscodes: list[str],
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not thscodes:
        return []
    data = await fuyao_get(
        "/api/a-share-index/prices/snapshot",
        {"thscodes": ",".join(thscodes)},
        store=store,
    )
    return list(data.get("item") or [])
