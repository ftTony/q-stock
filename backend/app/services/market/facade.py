from __future__ import annotations

import json
import logging
from typing import Any

from app.core.errors import AppError
from app.core.redis_client import cache_get, cache_set
from app.services.market import longbridge, providers
from app.services.market.aggregate import aggregate_candles
from app.services.market.candle_cache import candle_cache_key, singleflight
from app.services.market.candle_integrity import (
    filter_intraday_bars_by_venue,
    sanitize_candle_series,
)
from app.services.market.futu_market import futu_candles, futu_quote
from app.services.market.market_names import (
    enrich_search_results_seeded,
    is_latin_only_name,
    localized_name_from_quote,
    needs_search_name_enrichment,
    prefer_chinese_names,
)
from app.services.market.router import list_providers_for
from app.services.market.symbols import normalize_symbol

log = logging.getLogger(__name__)


def _normalize_quote(quote: dict[str, Any]) -> dict[str, Any]:
    """Frontend Quote uses `percentChange`; keep `changePercent` as alias."""
    pct = quote.get("percentChange")
    if pct is None:
        pct = quote.get("changePercent")
    try:
        pct_f = float(pct) if pct is not None else 0.0
    except (TypeError, ValueError):
        pct_f = 0.0
    quote["percentChange"] = pct_f
    quote["changePercent"] = pct_f
    return quote


async def get_quote(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    sym = normalize_symbol(symbol, asset_type)
    # v2: include US pre/post/overnight fields for watchlist second line.
    cache_key = f"mkt:q:v2:{asset_type}:{sym}"
    cached = await cache_get(cache_key)
    if cached:
        return _normalize_quote(json.loads(cached))

    errors: list[str] = []
    for pid in list_providers_for(asset_type, store):
        try:
            if pid == "longbridge":
                quote = await longbridge.lb_quote(store, sym, asset_type)
            elif pid == "futu":
                quote = await futu_quote(sym, asset_type, store=store)
            elif pid == "finnhub":
                quote = await providers.finnhub_quote(sym)
                quote["assetType"] = asset_type
            elif pid == "binance":
                quote = await providers.binance_quote(sym)
            elif pid == "okx":
                from app.services.market.okx import okx_quote

                quote = await okx_quote(sym, store=store)
            elif pid == "fuyao":
                from app.services.market.fuyao import fuyao_quote

                quote = await fuyao_quote(sym, store=store)
            else:
                continue
            quote = _normalize_quote(quote)
            await cache_set(cache_key, json.dumps(quote), 15 if asset_type == "crypto" else 20)
            return quote
        except Exception as exc:  # noqa: BLE001
            msg = str(exc)
            errors.append(f"{pid}: {msg}")
            log.warning("[market] quote via %s failed: %s", pid, msg)

    raise AppError(
        errors[0] if errors else "No market data providers",
        code="NO_CREDENTIALS" if any("not configured" in e.lower() for e in errors) else "UPSTREAM",
        status_code=503 if any("not configured" in e.lower() for e in errors) else 502,
    )


async def get_quotes(
    items: list[dict[str, str]],
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for item in items[:80]:
        try:
            out.append(await get_quote(item["symbol"], item["assetType"], store=store))
        except Exception:  # noqa: BLE001
            continue
    return out


async def _fetch_candles_uncached(
    *,
    sym: str,
    asset_type: str,
    resolution: str,
    frm: int,
    to: int,
    include_extended_hours: bool,
    adjust: str,
    cache_key: str,
    store: dict[str, Any] | None,
) -> dict[str, Any]:
    errors: list[str] = []
    for pid in list_providers_for(asset_type, store):
        try:
            if pid == "longbridge":
                candles = await longbridge.lb_candles(
                    store,
                    sym,
                    asset_type,
                    resolution=resolution,
                    frm=frm,
                    to=to,
                    extended_hours=include_extended_hours,
                    adjust=adjust,
                )
                source = "longbridge"
            elif pid == "futu":
                candles = await futu_candles(
                    sym,
                    asset_type,
                    resolution=resolution,
                    frm=frm,
                    to=to,
                    adjust=adjust,
                    store=store,
                )
                source = "futu"
            elif pid == "finnhub":
                candles = await providers.finnhub_candles(
                    sym, resolution=resolution, frm=frm, to=to
                )
                source = "finnhub"
            elif pid == "binance":
                candles = await providers.binance_candles(
                    sym, interval=resolution, frm=frm, to=to
                )
                source = "binance"
            elif pid == "okx":
                from app.services.market.okx import okx_candles

                candles = await okx_candles(
                    sym, interval=resolution, frm=frm, to=to, store=store
                )
                source = "okx"
            elif pid == "fuyao":
                from app.services.market.fuyao import fuyao_candles

                candles = await fuyao_candles(
                    sym,
                    interval=resolution,
                    frm=frm,
                    to=to,
                    store=store,
                )
                source = "fuyao"
            else:
                continue
            if resolution in {"T", "1", "5"}:
                candles = filter_intraday_bars_by_venue(
                    candles,
                    asset_type,
                    extended_hours=include_extended_hours,
                )
            else:
                candles = sanitize_candle_series(candles)
            if not candles:
                raise RuntimeError(f"{source} returned empty candles")
            # Aggregate W/M/Q/Y uniformly at the facade layer (parity with TS
            # route.ts). Idempotent: providers that already return week/month
            # bars (Futu ktype 3/4, Longbridge Period.Week/Month) group to one
            # bar per period and stay unchanged; daily-only providers (Finnhub,
            # Binance, Q/Y fallback) get proper aggregation.
            if resolution in {"W", "M", "Q", "Y"}:
                candles = aggregate_candles(candles, resolution)
            # Cap denser minute series harder than daily (1GB host).
            if resolution in {"T", "1", "5"}:
                cap = 400 if resolution == "5" else 500
            else:
                cap = 400
            truncated = len(candles) > cap
            if truncated:
                candles = candles[-cap:]
            # Frontend / docs expect `bars` (+ hasMore), not `candles`.
            payload = {
                "bars": candles,
                # Soft true: load-more may still find older history when not truncated.
                "hasMore": True if truncated else bool(candles),
                "resolution": resolution,
                "from": frm,
                "to": to,
                "source": source,
                "symbol": sym,
                "assetType": asset_type,
            }
            await cache_set(cache_key, json.dumps(payload), 60)
            return payload
        except Exception as exc:  # noqa: BLE001
            msg = str(exc)
            errors.append(f"{pid}: {msg}")
            log.warning("[market] candles via %s failed: %s", pid, msg)

    raise AppError(
        " | ".join(errors) if errors else "No market data providers",
        code="UPSTREAM",
        status_code=502,
    )


async def get_candles(
    symbol: str,
    asset_type: str,
    *,
    resolution: str = "D",
    frm: int,
    to: int,
    extended_hours: bool = False,
    adjust: str = "forward",
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    sym = normalize_symbol(symbol, asset_type)
    # Normalize adjust to the three frontend values (parity with TS route.ts).
    adjust = adjust if adjust in {"none", "forward", "backward"} else "forward"
    include_extended_hours = (
        extended_hours and asset_type == "stock" and resolution in {"T", "1", "5"}
    )
    # v3: coarse frm/to buckets + singleflight; adjust/session stay in key.
    session = "all" if include_extended_hours else "regular"
    cache_key = candle_cache_key(
        asset_type, sym, resolution, session, adjust, frm, to
    )
    cached = await cache_get(cache_key)
    if cached:
        return json.loads(cached)

    return await singleflight(
        cache_key,
        lambda: _fetch_candles_uncached(
            sym=sym,
            asset_type=asset_type,
            resolution=resolution,
            frm=frm,
            to=to,
            include_extended_hours=include_extended_hours,
            adjust=adjust,
            cache_key=cache_key,
            store=store,
        ),
    )


async def _enrich_search_result_names(
    results: list[dict[str, Any]],
    locale: str | None,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Parity with TS enrichSearchResultNames: seeds then up to 8 live quotes."""
    next_rows = enrich_search_results_seeded(results, locale)
    still_need = [r for r in next_rows if needs_search_name_enrichment(r, locale)][:8]
    if not still_need:
        return next_rows

    want_zh = prefer_chinese_names(locale)
    try:
        quotes = await get_quotes(
            [
                {
                    "symbol": str(r.get("symbol") or ""),
                    "assetType": str(r.get("assetType") or "stock"),
                }
                for r in still_need
            ],
            store=store,
        )
        by_key = {
            f"{q.get('assetType')}:{str(q.get('symbol') or '').upper()}": q for q in quotes
        }
        out: list[dict[str, Any]] = []
        for row in next_rows:
            if not needs_search_name_enrichment(row, locale):
                out.append(row)
                continue
            key = f"{row.get('assetType')}:{str(row.get('symbol') or '').upper()}"
            live = localized_name_from_quote(by_key.get(key), locale)
            if live and (not want_zh or not is_latin_only_name(live)):
                out.append({**row, "description": live})
            elif live:
                out.append({**row, "description": live})
            else:
                out.append(row)
        return out
    except Exception:  # noqa: BLE001
        return next_rows


async def search_symbols(
    q: str,
    asset_type: str,
    locale: str | None = None,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    query = q.strip()
    if len(query) < 1:
        return []
    loc_key = (locale or "").strip().lower() or "_"
    cache_key = f"mkt:search:v2:{asset_type}:{loc_key}:{query.lower()}"
    cached = await cache_get(cache_key)
    if cached:
        return json.loads(cached)

    errors: list[str] = []
    for pid in list_providers_for(asset_type, store):
        try:
            if pid == "longbridge":
                results = await longbridge.lb_search(query, asset_type)
            elif pid == "finnhub":
                results = await providers.finnhub_search(query)
                for r in results:
                    r["assetType"] = asset_type
            elif pid == "binance":
                results = await providers.binance_search(query)
            elif pid == "okx":
                from app.services.market.okx import okx_search

                results = await okx_search(query)
            elif pid == "fuyao":
                from app.services.market.fuyao import fuyao_search

                results = await fuyao_search(query, store=store)
            else:
                continue
            enriched = await _enrich_search_result_names(results, locale, store=store)
            await cache_set(cache_key, json.dumps(enriched), 120)
            return enriched
        except Exception as exc:  # noqa: BLE001
            msg = str(exc)
            errors.append(f"{pid}: {msg}")
            log.warning("[market] search via %s failed: %s", pid, msg)

    return []
