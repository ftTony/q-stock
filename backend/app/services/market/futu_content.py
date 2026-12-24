"""Futu content: company profile, executives, news / announcements.

Parity with TS lib/market/providers/futu-content.ts (by-security / search;
find-news removed 2026-10-20). Soft-degrades to [] / None on any failure.
"""

from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime, timezone
from typing import Any, Literal
from urllib.parse import quote

from app.core.redis_client import cache_get, cache_set
from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.symbols import normalize_symbol, to_futu_symbol

log = logging.getLogger(__name__)

_HTML_RE = re.compile(r"<[^>]+>")
_NOTICE_RE = re.compile(
    r"/notice/|notice|公告|filing|8-K|10-K|10-Q|SEC|招股|年报|中报|季报",
    re.I,
)


def _strip_html(s: str) -> str:
    return _HTML_RE.sub("", s or "").strip()


def _search_keyword(code: str, asset_type: str) -> str:
    bare = re.sub(r"^(US|HK|SH|SZ|BJ)\.", "", code, flags=re.I)
    if asset_type == "hk":
        return re.sub(r"^0+", "", bare) or bare
    return bare


def _locale_to_futu_lang(locale: str | None) -> str | None:
    if not locale:
        return None
    loc = locale.lower()
    if loc.startswith("zh-tw") or loc.startswith("zh-hk"):
        return "zh-HK"
    if loc.startswith("zh"):
        return "zh-CN"
    if loc.startswith("ja"):
        return "ja"
    if loc.startswith("en"):
        return "en"
    return None


def _attr(items: list[dict[str, Any]], attr_type: int) -> str | None:
    for row in items:
        if int(row.get("attribute_type") or 0) == attr_type:
            v = str(row.get("value") or "").strip()
            return v or None
    return None


async def get_futu_company(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    if not futu_configured(store):
        return None
    if asset_type not in {"stock", "hk", "cn"}:
        return None
    normalized = normalize_symbol(symbol, asset_type)
    code = to_futu_symbol(normalized, asset_type)
    key = f"futu:company:v2:{normalized}"
    try:
        cached = await cache_get(key)
        if cached:
            return json.loads(cached)
    except Exception:  # noqa: BLE001
        pass
    try:
        data = await futu_request(
            "GET",
            f"/api/v1.0/quote/{quote(code, safe='')}/company/profile",
            store=store,
        )
        items = (data or {}).get("items") or []
        if not items:
            return None
        company_name = _attr(items, 9)
        brief = _attr(items, 29) or _attr(items, 35)
        profile = {
            "name": company_name,
            "companyName": company_name,
            "ticker": _attr(items, 7) or normalized,
            "logo": None,  # Futu profile attrs rarely expose icon; Finnhub may fill
            "website": _attr(items, 23),
            "industry": _attr(items, 50),
            "country": _attr(items, 25) or _attr(items, 51),
            "exchange": _attr(items, 14) or _attr(items, 15),
            "founded": _attr(items, 13),
            "listed": _attr(items, 10),
            "employees": _attr(items, 18),
            "chairman": _attr(items, 37),
            "manager": _attr(items, 52) or _attr(items, 30),
            "secretary": _attr(items, 39),
            "brief": brief,
        }
        if not (profile.get("name") or profile.get("brief") or profile.get("ticker")):
            return None
        await cache_set(key, json.dumps(profile, ensure_ascii=False), 600)
        return profile
    except Exception as exc:  # noqa: BLE001
        log.warning("[futu-content] company: %s", str(exc)[:160])
        return None


async def get_futu_executives(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not futu_configured(store):
        return []
    if asset_type not in {"stock", "hk", "cn"}:
        return []
    normalized = normalize_symbol(symbol, asset_type)
    code = to_futu_symbol(normalized, asset_type)
    key = f"futu:exec:v2:{normalized}"
    try:
        cached = await cache_get(key)
        if cached:
            return json.loads(cached)
    except Exception:  # noqa: BLE001
        pass
    try:
        data = await futu_request(
            "GET",
            f"/api/v1.0/quote/{quote(code, safe='')}/company/leader",
            store=store,
        )
        rows = (data or {}).get("leader_list") or (data or {}).get("items") or []
        out: list[dict[str, Any]] = []
        for row in rows:
            name = (row.get("display_leader_name") or row.get("leader_name") or "").strip()
            if not name:
                continue
            age_raw = row.get("leader_age")
            try:
                age = int(age_raw) if age_raw not in (None, "") else None
            except (TypeError, ValueError):
                age = None
            out.append(
                {
                    "name": name,
                    "title": (row.get("position_name") or "").strip() or None,
                    "age": age,
                }
            )
        await cache_set(key, json.dumps(out, ensure_ascii=False), 600)
        return out
    except Exception as exc:  # noqa: BLE001
        log.warning("[futu-content] executives: %s", str(exc)[:160])
        return []


def _news_rows_of(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        if isinstance(data.get("list"), list):
            return data["list"]
        if isinstance(data.get("items"), list):
            return data["items"]
    return []


def _parse_news_time(raw: Any) -> int:
    now = int(time.time())
    if raw is None or raw == "":
        return now
    if isinstance(raw, (int, float)) and raw > 0:
        return int(raw / 1000) if raw > 1e12 else int(raw)
    try:
        as_num = float(raw)
        if as_num > 0:
            return int(as_num / 1000) if as_num > 1e12 else int(as_num)
    except (TypeError, ValueError):
        pass
    try:
        ms = datetime.fromisoformat(str(raw).replace("Z", "+00:00")).timestamp()
        return int(ms)
    except Exception:  # noqa: BLE001
        return now


def _is_notice_like(row: dict[str, Any], headline: str, url: str | None) -> bool:
    sub = str(row.get("news_sub_type") or row.get("news_type") or "").lower()
    if "notice" in sub or sub == "2" or "公告" in sub or "filing" in sub:
        return True
    blob = f"{headline} {url or ''} {row.get('path') or ''}"
    return bool(_NOTICE_RE.search(blob))


def _map_news_rows(
    data: Any,
    limit: int,
    *,
    prefer_notice: bool = False,
) -> list[dict[str, Any]]:
    mapped: list[dict[str, Any]] = []
    for row in _news_rows_of(data):
        headline = _strip_html(str(row.get("title") or row.get("headline") or ""))
        if not headline:
            continue
        url = row.get("url") or None
        mapped.append(
            {
                "headline": headline,
                "url": url,
                "datetime": _parse_news_time(
                    row.get("publish_time")
                    if row.get("publish_time") is not None
                    else row.get("published_at")
                ),
                "image": row.get("img_url") or row.get("image") or None,
                "source": "futu",
                "_notice": _is_notice_like(row, headline, url),
            }
        )
    preferred = (
        [r for r in mapped if r["_notice"]] if prefer_notice else mapped
    )
    out: list[dict[str, Any]] = []
    for row in preferred[:limit]:
        row = dict(row)
        row.pop("_notice", None)
        out.append(row)
    return out


async def _fetch_futu_news(
    symbol: str,
    asset_type: str,
    news_type: Literal[1, 2],
    locale: str | None,
    *,
    limit: int = 30,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not futu_configured(store):
        return []
    if asset_type not in {"stock", "hk"}:
        return []
    normalized = normalize_symbol(symbol, asset_type)
    code = to_futu_symbol(normalized, asset_type)
    keyword = _search_keyword(code, asset_type)
    lang = _locale_to_futu_lang(locale)
    page_size = min(50, max(1, limit))
    cache_key = f"futu:news-v3:{news_type}:{normalized}:{lang or ''}:{page_size}"
    try:
        cached = await cache_get(cache_key)
        if cached:
            return json.loads(cached)
    except Exception:  # noqa: BLE001
        pass

    type_label = "Notice" if news_type == 2 else "News"
    type_alt = "NOTICE" if news_type == 2 else "NEWS"
    prefer_notice = news_type == 2

    attempts: list[dict[str, Any]] = [
        {"code": code, "page_size": page_size, "news_type": type_label},
        {"code": code, "page_size": page_size, "news_sub_type": news_type},
        {"code": code, "page_size": page_size, "news_type": type_alt},
    ]
    if news_type == 1:
        attempts.append({"code": code, "page_size": page_size})
    if lang:
        for q in attempts:
            q["lang"] = lang

    mapped: list[dict[str, Any]] = []
    for query in attempts:
        try:
            data = await futu_request(
                "GET", "/api/v1.0/news/by-security", query=query, store=store
            )
            mapped = _map_news_rows(data, page_size, prefer_notice=prefer_notice)
            if mapped:
                break
        except Exception as exc:  # noqa: BLE001
            msg = str(exc)
            if "-10" not in msg and "404" not in msg:
                log.warning("[futu-content] by-security: %s", msg[:160])

    if not mapped:
        search_attempts: list[dict[str, Any]] = [
            {"keyword": keyword, "page_size": page_size, "news_sub_type": news_type},
            {"keyword": code, "page_size": page_size, "news_type": type_label},
        ]
        if news_type == 1:
            search_attempts.append({"keyword": keyword, "page_size": page_size})
        if lang:
            for q in search_attempts:
                q["lang"] = lang
        for query in search_attempts:
            try:
                data = await futu_request(
                    "GET", "/api/v1.0/news/search", query=query, store=store
                )
                mapped = _map_news_rows(data, page_size, prefer_notice=prefer_notice)
                if mapped:
                    break
            except Exception as exc:  # noqa: BLE001
                msg = str(exc)
                if "-10" not in msg and "404" not in msg:
                    log.warning("[futu-content] news/search: %s", msg[:160])

    try:
        await cache_set(cache_key, json.dumps(mapped, ensure_ascii=False), 300)
    except Exception:  # noqa: BLE001
        pass
    return mapped


async def get_futu_news(
    symbol: str,
    asset_type: str,
    locale: str | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    return await _fetch_futu_news(symbol, asset_type, 1, locale, store=store)


async def get_futu_press(
    symbol: str,
    asset_type: str,
    locale: str | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    rows = await _fetch_futu_news(symbol, asset_type, 2, locale, store=store)
    out: list[dict[str, Any]] = []
    for row in rows:
        dt = row.get("datetime")
        iso = (
            datetime.fromtimestamp(int(dt), tz=timezone.utc).isoformat()
            if isinstance(dt, (int, float))
            else None
        )
        out.append(
            {
                "headline": row.get("headline"),
                "datetime": iso,
                "url": row.get("url"),
                "source": "futu",
            }
        )
    return out
