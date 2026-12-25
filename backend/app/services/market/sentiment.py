"""Adanos sentiment soft-degrade (parity with TS client)."""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

import httpx

log = logging.getLogger(__name__)


async def resolve_sentiment(symbol: str | None, asset_type: str) -> dict[str, Any]:
    """Adanos soft degrade when key missing / upstream fails."""
    key = os.environ.get("ADANOS_API_KEY", "").strip()

    def _empty(source: str, message: str) -> dict[str, Any]:
        return {"available": False, "source": source, "message": message}

    if not key:
        msg = "ADANOS_API_KEY not configured"
        if symbol:
            return {"sentiment": {"news": _empty("adanos", msg)}, "degraded": True}
        return {"market": _empty("adanos", msg), "degraded": True}

    if asset_type == "hk":
        if symbol:
            return {
                "sentiment": {
                    "news": _empty("hk", "HK sentiment not available via Adanos"),
                }
            }
        return {
            "market": _empty("hk", "HK market sentiment not available via Adanos"),
        }

    base = "https://api.adanos.org"
    headers = {"X-API-Key": key}
    try:
        async with httpx.AsyncClient(trust_env=False, timeout=8.0) as client:
            if not symbol:
                path = (
                    "/reddit/crypto/v1/market-sentiment"
                    if asset_type == "crypto"
                    else "/news/stocks/v1/market-sentiment"
                )
                res = await client.get(f"{base}{path}", headers=headers)
                res.raise_for_status()
                payload = res.json()
                data = payload if isinstance(payload, dict) else {}
                data = {
                    **data,
                    "available": True,
                    "source": (
                        "reddit-crypto" if asset_type == "crypto" else "news-stocks"
                    ),
                }
                return {"market": data}

            sym = symbol.upper()
            if asset_type == "crypto":
                res = await client.get(
                    f"{base}/reddit/crypto/v1/token/{sym}", headers=headers
                )
                res.raise_for_status()
                data = {**res.json(), "available": True, "source": "reddit-crypto"}
                return {"sentiment": {"reddit": data}}

            news_res, reddit_res = await asyncio.gather(
                client.get(f"{base}/news/stocks/v1/stock/{sym}", headers=headers),
                client.get(f"{base}/reddit/stocks/v1/stock/{sym}", headers=headers),
                return_exceptions=True,
            )
            sentiment: dict[str, Any] = {}
            if isinstance(news_res, httpx.Response) and news_res.is_success:
                sentiment["news"] = {
                    **news_res.json(),
                    "available": True,
                    "source": "news-stocks",
                }
            else:
                sentiment["news"] = _empty("news-stocks", "unavailable")
            if isinstance(reddit_res, httpx.Response) and reddit_res.is_success:
                sentiment["reddit"] = {
                    **reddit_res.json(),
                    "available": True,
                    "source": "reddit-stocks",
                }
            else:
                sentiment["reddit"] = _empty("reddit-stocks", "unavailable")
            return {"sentiment": sentiment}
    except Exception as exc:  # noqa: BLE001
        log.warning("[sentiment] %s", exc)
        msg = "Sentiment temporarily unavailable"
        if symbol:
            return {"sentiment": {"news": _empty("adanos", msg)}, "degraded": True}
        return {"market": _empty("adanos", msg), "degraded": True}
