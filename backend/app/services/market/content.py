"""Content / board endpoints with soft degrade + list caps."""

from __future__ import annotations

import asyncio
import logging
from typing import Any

import httpx

from app.core.settings import get_settings
from app.services.market.facade import get_quotes
from app.services.market.ipo import resolve_ipo
from app.services.market.router import is_provider_enabled
from app.services.market.sentiment import resolve_sentiment
from app.services.market.symbols import (
    POPULAR_CN,
    POPULAR_CRYPTO,
    POPULAR_HK,
    POPULAR_STOCKS,
    indices_for_market,
)

log = logging.getLogger(__name__)


def _empty_boards() -> dict[str, list]:
    return {"hot": [], "gainers": [], "losers": []}


def _pct(q: dict[str, Any]) -> float:
    try:
        raw = q.get("percentChange")
        if raw is None:
            raw = q.get("changePercent")
        return float(raw if raw is not None else 0)
    except (TypeError, ValueError):
        return 0.0


def _sort_boards(
    quotes: list[dict[str, Any]],
    limit: int,
    hot_limit: int | None = None,
) -> dict[str, list]:
    # Ensure frontend Quote shape (`percentChange`) on every row.
    for q in quotes:
        pct = _pct(q)
        q["percentChange"] = pct
        q["changePercent"] = pct
    hot_n = hot_limit if hot_limit is not None else limit
    hot = quotes[:hot_n]
    gainers = sorted(quotes, key=_pct, reverse=True)[:limit]
    losers = sorted(quotes, key=_pct)[:limit]
    return {"hot": hot, "gainers": gainers, "losers": losers}


def _ranks_response(payload: dict[str, Any], *, override: dict[str, Any] | None = None) -> dict[str, Any]:
    """Strip internal `ts` for API clients; allow stale/source overrides."""
    out = {
        "boards": payload.get("boards") or _empty_boards(),
        "source": payload.get("source"),
        "degraded": bool(payload.get("degraded")),
    }
    if override:
        out.update(override)
    return out


async def resolve_ranks(
    asset_type: str,
    limit: int = 15,
    hot_limit: int | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Boards: Worker precompute → Futu → popular fallback (soft degrade)."""
    n = min(50, max(5, limit))
    hot_n = min(50, max(n, hot_limit if hot_limit and hot_limit > 0 else n))

    if asset_type == "crypto":
        items = [{"symbol": s, "assetType": "crypto"} for s in POPULAR_CRYPTO[:n]]
        try:
            quotes = await get_quotes(items, store=store)
            return {
                "boards": {
                    "hot": quotes,
                    "gainers": [],
                    "losers": [],
                },
                "source": "popular",
                "degraded": False,
            }
        except Exception as exc:  # noqa: BLE001
            log.warning("[ranks] crypto %s", exc)
            return {"boards": _empty_boards(), "source": None, "degraded": True}

    stale_payload: dict[str, Any] | None = None
    if asset_type in {"stock", "hk", "cn"}:
        from app.services.market.rank_board_cache import (
            build_ranks_payload,
            read_ranks_board_cache,
            write_ranks_board_cache,
        )

        cached, age = await read_ranks_board_cache(asset_type, hot_n, n)
        if cached is not None and age == "fresh":
            return _ranks_response(cached)
        if cached is not None and age == "stale":
            stale_payload = cached

        from app.services.market.futu_http import futu_configured
        from app.services.market.futu_rank import get_futu_rank_boards

        if futu_configured(store):
            try:
                boards = await asyncio.wait_for(
                    get_futu_rank_boards(asset_type, n, hot_n, store=store),
                    timeout=4.0,
                )
                payload = build_ranks_payload(
                    boards, source="futu", degraded=False
                )
                try:
                    await write_ranks_board_cache(asset_type, hot_n, n, payload)
                except Exception as exc:  # noqa: BLE001
                    log.debug("[ranks] cache write skipped: %s", exc)
                return _ranks_response(payload)
            except Exception as exc:  # noqa: BLE001
                log.warning("[ranks] futu failed, fallback: %s", exc)

        if stale_payload is not None:
            return _ranks_response(
                stale_payload,
                override={"source": "cache-stale", "degraded": True},
            )

    if asset_type == "hk":
        items = [{"symbol": s, "assetType": "hk"} for s in POPULAR_HK[: max(n, hot_n)]]
    elif asset_type == "cn":
        items = [{"symbol": s, "assetType": "cn"} for s in POPULAR_CN[: max(n, hot_n)]]
    else:
        items = [
            {"symbol": s, "assetType": "stock"} for s in POPULAR_STOCKS[: max(n, hot_n)]
        ]
    try:
        quotes = await get_quotes(items, store=store)
        boards = _sort_boards(quotes, n, hot_n)
        return {
            "boards": boards,
            "source": "popular-fallback",
            "degraded": True,
        }
    except Exception as exc:  # noqa: BLE001
        log.warning("[ranks] %s", exc)
        if stale_payload is not None:
            return _ranks_response(
                stale_payload,
                override={"source": "cache-stale", "degraded": True},
            )
        return {"boards": _empty_boards(), "source": None, "degraded": True}


async def resolve_industry_ranks(
    asset_type: str,
    limit: int = 40,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    from app.services.market.industry import resolve_industry_heatmap

    return await resolve_industry_heatmap(asset_type, limit, store=store)


async def resolve_indices(
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    defs = indices_for_market(asset_type)
    if not defs:
        return {"indices": [], "quotes": []}
    items = [{"symbol": d["symbol"], "assetType": d["assetType"]} for d in defs]
    try:
        quotes = await get_quotes(items, store=store)
        by_sym = {q.get("symbol"): q for q in quotes}
        indices = []
        for d in defs:
            q = by_sym.get(d["symbol"]) or by_sym.get(d["symbol"].lstrip("0"))
            indices.append(
                {
                    **d,
                    "price": q.get("price") if q else None,
                    "change": q.get("change") if q else None,
                    "changePercent": q.get("changePercent") if q else None,
                    "source": q.get("source") if q else None,
                }
            )
        return {"indices": indices, "source": quotes[0].get("source") if quotes else None}
    except Exception as exc:  # noqa: BLE001
        log.warning("[indices] %s", exc)
        return {"indices": [], "degraded": True, "error": str(exc)}


async def resolve_earnings(symbol: str, asset_type: str, *, scope: str | None = None) -> dict[str, Any]:
    _ = (asset_type, scope)
    empty = {
        "symbol": symbol.upper(),
        "surprises": [],
        "calendar": {"upcoming": [], "recent": []},
        "metrics": [],
        "statement": None,
        "balance": None,
        "cashflow": None,
        "source": None,
        "degraded": True,
    }
    if not is_provider_enabled("finnhub"):
        return empty
    key = get_settings().finnhub_api_key.strip()
    if not key:
        return empty
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=8.0) as client:
            res = await client.get(
                "https://finnhub.io/api/v1/stock/metric",
                params={"symbol": symbol.upper(), "metric": "all", "token": key},
            )
            res.raise_for_status()
            data = res.json()
        metric = data.get("metric") or {}
        metrics = []
        for k, v in list(metric.items())[:40]:
            if isinstance(v, (int, float)):
                metrics.append({"key": k, "value": float(v)})
        empty["metrics"] = metrics
        empty["source"] = "finnhub" if metrics else None
        empty["degraded"] = len(metrics) == 0
        return empty
    except Exception as exc:  # noqa: BLE001
        log.warning("[earnings] %s", exc)
        empty["error"] = str(exc)
        return empty


def _map_finnhub_company_profile(fh: dict[str, Any]) -> dict[str, Any]:
    """Map Finnhub profile2 → frontend CompanyProfile (incl. logo)."""
    employees = fh.get("employeeTotal")
    if employees is None:
        employees = fh.get("employees")
    return {
        "name": fh.get("name"),
        "companyName": fh.get("name"),
        "ticker": fh.get("ticker"),
        "logo": fh.get("logo"),
        "website": fh.get("weburl"),
        "industry": fh.get("finnhubIndustry"),
        "country": fh.get("country"),
        "currency": fh.get("currency"),
        "exchange": fh.get("exchange"),
        "listed": fh.get("ipo"),
        "employees": str(employees) if employees not in (None, "") else None,
        "brief": fh.get("description"),
    }


def _profile_present(profile: dict[str, Any] | None, officers: list) -> bool:
    if profile and (profile.get("name") or profile.get("brief") or profile.get("ticker")):
        return True
    return len(officers) > 0


async def _fill_logo_from_finnhub(
    profile: dict[str, Any] | None,
    symbol: str,
    asset_type: str,
) -> dict[str, Any] | None:
    """US Finnhub logo only — never overwrite broker name/brief."""
    if not profile or (profile.get("logo") or "").strip():
        return profile
    if asset_type != "stock" or not is_provider_enabled("finnhub"):
        return profile
    key = get_settings().finnhub_api_key.strip()
    if not key:
        return profile
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=8.0) as client:
            res = await client.get(
                "https://finnhub.io/api/v1/stock/profile2",
                params={"symbol": symbol.upper(), "token": key},
            )
            res.raise_for_status()
            raw = res.json() or {}
        logo = (raw.get("logo") or "").strip()
        if logo:
            return {**profile, "logo": logo}
    except Exception as exc:  # noqa: BLE001
        log.warning("[company] finnhub logo fill: %s", exc)
    return profile


async def resolve_company(
    symbol: str,
    asset_type: str,
    locale: str | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    empty: dict[str, Any] = {"profile": None, "officers": [], "source": None, "degraded": True}
    if asset_type == "crypto":
        return empty
    sym = symbol.upper()

    if asset_type in {"stock", "hk", "cn"} and is_provider_enabled("futu"):
        try:
            from app.services.market.futu_content import (
                get_futu_company,
                get_futu_executives,
            )

            profile, officers = await asyncio.gather(
                get_futu_company(sym, asset_type, store=store),
                get_futu_executives(sym, asset_type, store=store),
            )
            if _profile_present(profile, officers):
                return {
                    "profile": await _fill_logo_from_finnhub(profile, sym, asset_type),
                    "officers": officers,
                    "source": "futu",
                    "degraded": False,
                }
        except Exception as exc:  # noqa: BLE001
            log.warning("[company] futu: %s", exc)

    if asset_type == "stock" and is_provider_enabled("finnhub"):
        key = get_settings().finnhub_api_key.strip()
        if not key:
            return empty
        try:
            async with httpx.AsyncClient(trust_env=False, timeout=8.0) as client:
                res = await client.get(
                    "https://finnhub.io/api/v1/stock/profile2",
                    params={"symbol": sym, "token": key},
                )
                res.raise_for_status()
                raw = res.json() or None
            if not raw or not raw.get("name"):
                return empty
            profile = _map_finnhub_company_profile(raw)
            return {
                "profile": profile,
                "officers": [],
                "source": "finnhub",
                "degraded": False,
            }
        except Exception as exc:  # noqa: BLE001
            log.warning("[company] %s", exc)
            empty["error"] = str(exc)
            return empty
    _ = locale
    return empty


async def resolve_news(
    symbol: str | None,
    asset_type: str,
    *,
    limit: int = 40,
    locale: str | None = None,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    n = min(60, max(1, limit))
    if symbol and asset_type in {"stock", "hk"} and is_provider_enabled("futu"):
        try:
            from app.services.market.futu_content import get_futu_news

            rows = await get_futu_news(symbol, asset_type, locale, store=store)
            if rows:
                return {
                    "news": rows[:n],
                    "source": "futu",
                    "degraded": False,
                }
        except Exception as exc:  # noqa: BLE001
            log.warning("[news] futu: %s", exc)

    key = get_settings().finnhub_api_key.strip()
    if not key or not is_provider_enabled("finnhub"):
        return {"news": [], "source": None, "degraded": True}
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=8.0) as client:
            if symbol:
                res = await client.get(
                    "https://finnhub.io/api/v1/company-news",
                    params={
                        "symbol": symbol.upper(),
                        "from": "2020-01-01",
                        "to": "2099-01-01",
                        "token": key,
                    },
                )
            else:
                category = "crypto" if asset_type == "crypto" else "general"
                res = await client.get(
                    "https://finnhub.io/api/v1/news",
                    params={"category": category, "token": key},
                )
            res.raise_for_status()
            rows = res.json() or []
        news = []
        for item in rows[:n]:
            news.append(
                {
                    "id": item.get("id"),
                    "headline": item.get("headline") or item.get("title"),
                    "summary": item.get("summary") or "",
                    "url": item.get("url"),
                    "source": item.get("source"),
                    "datetime": item.get("datetime"),
                    "image": item.get("image"),
                }
            )
        return {"news": news, "source": "finnhub", "degraded": len(news) == 0}
    except Exception as exc:  # noqa: BLE001
        log.warning("[news] %s", exc)
        return {"news": [], "source": None, "degraded": True, "error": str(exc)}


async def resolve_press(
    symbol: str,
    asset_type: str,
    *,
    limit: int = 40,
    locale: str | None = None,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    n = min(60, max(1, limit))
    if asset_type == "crypto":
        return {"press": [], "degraded": True, "source": None}
    if asset_type in {"stock", "hk"} and is_provider_enabled("futu"):
        try:
            from app.services.market.futu_content import get_futu_press

            rows = await get_futu_press(symbol, asset_type, locale, store=store)
            if rows:
                return {
                    "press": rows[:n],
                    "source": "futu",
                    "degraded": False,
                }
        except Exception as exc:  # noqa: BLE001
            log.warning("[press] futu: %s", exc)

    if asset_type == "stock" and is_provider_enabled("finnhub"):
        key = get_settings().finnhub_api_key.strip()
        if key:
            try:
                async with httpx.AsyncClient(trust_env=False, timeout=8.0) as client:
                    res = await client.get(
                        "https://finnhub.io/api/v1/press-releases",
                        params={"symbol": symbol.upper(), "token": key},
                    )
                    if res.is_success:
                        data = res.json() or {}
                        major = data.get("majorDevelopment") or []
                        press = []
                        for item in major[:n]:
                            press.append(
                                {
                                    "headline": item.get("headline"),
                                    "datetime": item.get("datetime"),
                                    "url": item.get("url"),
                                    "description": item.get("description"),
                                    "source": "finnhub",
                                }
                            )
                        return {
                            "press": press,
                            "source": "finnhub" if press else None,
                            "degraded": len(press) == 0,
                        }
            except Exception as exc:  # noqa: BLE001
                log.warning("[press] finnhub: %s", exc)
    return {"press": [], "source": None, "degraded": True, "limit": n}


