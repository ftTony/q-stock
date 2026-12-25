"""Gather watchlist close-digest rows (quotes + sentiment + bounded AI)."""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis_client import cache_get, cache_set
from app.core.settings import get_settings
from app.services import ai_features as ai_feats
from app.services.market import content as content_svc
from app.services.market.facade import get_quotes
from app.services.market_creds import load_user_market_creds

log = logging.getLogger(__name__)

DigestLocale = Literal["zh-CN", "zh-TW", "en"]
AI_TTL_SEC = 6 * 60 * 60


def locale_from_user(code: str | None) -> DigestLocale:
    raw = (code or "").replace("-", "_")
    if raw in {"zh_TW", "zhTW"}:
        return "zh-TW"
    if raw == "en":
        return "en"
    return "zh-CN"


def _format_sentiment(snap: dict[str, Any] | None) -> str:
    if not snap or not snap.get("available"):
        return "—"
    parts: list[str] = []
    score = snap.get("sentiment_score")
    if isinstance(score, (int, float)):
        parts.append(f"score {float(score):.2f}")
    bull = snap.get("bullish_pct")
    if isinstance(bull, (int, float)):
        parts.append(f"bull {float(bull):.0f}%")
    trend = snap.get("trend")
    if trend:
        parts.append(str(trend))
    return " · ".join(parts) if parts else "—"


def _pick_symbol_sentiment(bundle: dict[str, Any]) -> dict[str, Any] | None:
    news = bundle.get("news") if isinstance(bundle.get("news"), dict) else None
    reddit = bundle.get("reddit") if isinstance(bundle.get("reddit"), dict) else None
    if news and news.get("available"):
        return news
    if reddit and reddit.get("available"):
        return reddit
    return news or reddit


def _format_ai_advice(result: dict[str, Any]) -> str:
    if not result.get("available") or not isinstance(result.get("analysis"), dict):
        msg = result.get("message")
        return (str(msg)[:120] if msg else "—")
    a = result["analysis"]
    bias = a.get("bias") or "neutral"
    arrow = "↑" if bias == "bullish" else "↓" if bias == "bearish" else "→"
    try:
        conf = int(round(float(a.get("confidence") or 0) * 100))
    except (TypeError, ValueError):
        conf = 0
    summary = " ".join(str(a.get("summary") or "").split())[:160]
    return f"{arrow} {bias} ({conf}%) {summary}"


async def _map_pool(items: list[Any], limit: int, fn) -> list[Any]:  # type: ignore[no-untyped-def]
    sem = asyncio.Semaphore(max(1, limit))

    async def _one(item: Any) -> Any:
        async with sem:
            return await fn(item)

    return list(await asyncio.gather(*[_one(i) for i in items]))


async def gather_watchlist_digest(
    db: AsyncSession,
    *,
    user_id: str,
    locale: str | None,
    trade_date: str,
    items: list[dict[str, str]],
    ai_max: int | None = None,
) -> dict[str, Any]:
    settings = get_settings()
    dig_locale = locale_from_user(locale)
    max_ai = (
        ai_max
        if ai_max is not None
        else max(0, int(settings.watchlist_digest_ai_max or 8))
    )
    sliced = items[:40]

    store = None
    try:
        store = await load_user_market_creds(db, user_id)
    except Exception:  # noqa: BLE001
        store = None

    quotes: list[dict[str, Any]] = []
    try:
        quotes = await get_quotes(
            [{"symbol": i["symbol"], "assetType": i["assetType"]} for i in sliced],
            store=store,
        )
    except Exception:  # noqa: BLE001
        quotes = []
    qmap = {f"{q.get('assetType')}:{q.get('symbol')}": q for q in quotes}

    market_sentiment = "—"
    try:
        market_res = await content_svc.resolve_sentiment(None, "stock")
        market = market_res.get("market") if isinstance(market_res, dict) else None
        market_sentiment = _format_sentiment(
            market if isinstance(market, dict) else None
        )
    except Exception:  # noqa: BLE001
        market_sentiment = "—"

    ai_keys = {
        f"{i['assetType']}:{i['symbol'].upper()}"
        for i in sliced[:max_ai]
    }

    async def _sentiment_for(item: dict[str, str]) -> str:
        try:
            res = await content_svc.resolve_sentiment(item["symbol"], item["assetType"])
            bundle = res.get("sentiment") if isinstance(res, dict) else None
            if not isinstance(bundle, dict):
                return "—"
            return _format_sentiment(_pick_symbol_sentiment(bundle))
        except Exception:  # noqa: BLE001
            return "—"

    async def _ai_for(item: dict[str, str]) -> str:
        key = f"{item['assetType']}:{item['symbol'].upper()}"
        if key not in ai_keys:
            return "—"
        cache_key = (
            f"ai:trend:digest:{user_id}:{item['assetType']}:"
            f"{item['symbol'].upper()}:{dig_locale}:{trade_date}"
        )
        try:
            hit = await cache_get(cache_key)
            if hit:
                result = json.loads(hit)
            else:
                result = await ai_feats.analyze_trend(
                    db,
                    user_id=user_id,
                    symbol=item["symbol"],
                    asset_type=item["assetType"],
                    locale=dig_locale,
                )
                await cache_set(
                    cache_key, json.dumps(result, default=str), AI_TTL_SEC
                )
            return _format_ai_advice(result if isinstance(result, dict) else {})
        except Exception:  # noqa: BLE001
            return "—"

    sentiments = await _map_pool(sliced, 3, _sentiment_for)
    ai_advice = await _map_pool(sliced, 1, _ai_for)

    rows: list[dict[str, Any]] = []
    for idx, item in enumerate(sliced):
        q = qmap.get(f"{item['assetType']}:{item['symbol']}") or {}
        price = q.get("price")
        pct = q.get("percentChange")
        rows.append(
            {
                "symbol": item["symbol"],
                "assetType": item["assetType"],
                "price": float(price) if isinstance(price, (int, float)) else None,
                "percentChange": float(pct)
                if isinstance(pct, (int, float))
                else None,
                "sentiment": sentiments[idx] if idx < len(sentiments) else "—",
                "aiAdvice": ai_advice[idx] if idx < len(ai_advice) else "—",
            }
        )

    return {
        "tradeDate": trade_date,
        "locale": dig_locale,
        "marketSentiment": market_sentiment,
        "rows": rows,
    }
