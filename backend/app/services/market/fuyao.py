"""Fuyao A-share market provider (enable when API key configured)."""

from __future__ import annotations

import logging
import time
from typing import Any

from app.services.market import fuyao_client as client
from app.services.market.providers import ProviderError
from app.services.market.symbols import (
    is_cn_index_thscode,
    normalize_cn_thscode,
    normalize_symbol,
)

log = logging.getLogger(__name__)


def _snapshot_to_quote(row: dict[str, Any], symbol: str) -> dict[str, Any]:
    price = float(row.get("last_price") or 0)
    prev = float(row.get("prev_price") or 0)
    if row.get("price_change") is not None:
        change = float(row["price_change"])
    else:
        change = price - prev
    if row.get("price_change_ratio_pct") is not None:
        pct = float(row["price_change_ratio_pct"])
    else:
        pct = (change / prev * 100) if prev else 0.0
    volume = float(row.get("volume") or 0)
    turnover = float(row.get("turnover") or 0)
    out: dict[str, Any] = {
        "symbol": symbol,
        "assetType": "cn",
        "price": price,
        "change": change,
        "percentChange": pct,
        "changePercent": pct,
        "high": float(row.get("high_price") or price),
        "low": float(row.get("low_price") or price),
        "open": float(row.get("open_price") or price),
        "previousClose": prev or price,
        "timestamp": int(time.time()),
        "asOf": int(time.time()),
        "source": "fuyao",
    }
    if volume > 0:
        out["volume"] = volume
    if turnover > 0:
        out["turnover"] = turnover
    return out


async def fuyao_quote(
    symbol: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if not client.has_fuyao_creds(store):
        raise ProviderError("Fuyao not configured", status=503)
    normalized = normalize_symbol(symbol, "cn")
    thscode = normalize_cn_thscode(normalized)
    is_index = is_cn_index_thscode(thscode)
    try:
        rows = (
            await client.fuyao_index_snapshot([thscode], store=store)
            if is_index
            else await client.fuyao_snapshot([thscode], store=store)
        )
    except ProviderError:
        raise
    except Exception as exc:  # noqa: BLE001
        raise ProviderError(str(exc) or "Fuyao quote failed") from exc
    row = rows[0] if rows else None
    if not row or not (float(row.get("last_price") or 0) > 0):
        raise ProviderError(f"No Fuyao quote for {thscode}")
    return _snapshot_to_quote(row, normalized)


async def fuyao_candles(
    symbol: str,
    *,
    interval: str,
    frm: int,
    to: int,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not client.has_fuyao_creds(store):
        raise ProviderError("Fuyao not configured", status=503)
    # Daily only for now (parity with limited Fuyao historical interval).
    if interval not in {"D", "W", "M", "Q", "Y"}:
        raise ProviderError(f"Fuyao candles do not support interval={interval}")
    normalized = normalize_symbol(symbol, "cn")
    thscode = normalize_cn_thscode(normalized)
    bars_raw = await client.fuyao_historical_daily(thscode, frm, to, store=store)
    out: list[dict[str, Any]] = []
    for b in bars_raw:
        ms = float(b.get("date_ms") or b.get("timestamp") or 0)
        if not ms:
            continue
        out.append(
            {
                "time": int(ms // 1000),
                "open": float(b.get("open_price") or 0),
                "high": float(b.get("high_price") or 0),
                "low": float(b.get("low_price") or 0),
                "close": float(b.get("close_price") or 0),
                "volume": float(b.get("volume") or 0),
            }
        )
    return sorted(out, key=lambda x: x["time"])


async def fuyao_search(
    q: str,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not client.has_fuyao_creds(store):
        return []
    query = q.strip()
    if not query:
        return []
    try:
        hits = await client.fuyao_search_tickers(query, 20, store=store)
        results: list[dict[str, Any]] = []
        for h in hits:
            thscode = (h.get("thscode") or "").upper()
            if "." not in thscode:
                continue
            sym = normalize_symbol(thscode, "cn")
            name = (h.get("name") or "").strip() or sym
            results.append(
                {
                    "symbol": sym,
                    "name": name,
                    "displaySymbol": sym,
                    "description": name,
                    "assetType": "cn",
                    "type": "A-Share",
                    "exchange": thscode.split(".")[-1] if "." in thscode else "",
                }
            )
        return results
    except Exception as exc:  # noqa: BLE001
        log.warning("[fuyao] search failed: %s", exc)
        try:
            sym = normalize_symbol(query, "cn")
            return [
                {
                    "symbol": sym,
                    "name": sym,
                    "displaySymbol": sym,
                    "description": sym,
                    "assetType": "cn",
                    "type": "A-Share",
                    "exchange": "",
                }
            ]
        except Exception:  # noqa: BLE001
            return []
