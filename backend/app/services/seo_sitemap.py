"""Build daily sitemap artifacts (seeds + ranks + DB activity)."""

from __future__ import annotations

import logging
import os
import re
from pathlib import Path
from xml.sax.saxutils import escape

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.settings import get_settings
from app.models.alerts import PriceAlert
from app.models.paper import PaperOrder, PaperPosition
from app.models.watchlist import WatchlistItem
from app.services.market import content as content_svc
from app.services.market.symbols import (
    POPULAR_CN,
    POPULAR_CRYPTO,
    POPULAR_HK,
    POPULAR_STOCKS,
    normalize_symbol,
)

log = logging.getLogger(__name__)

MARKETS = ("stock", "hk", "cn", "crypto")
LAYOUT = "py2"


def seo_origin() -> str:
    origin = (get_settings().app_url or "https://www.q-stock.cn").rstrip("/")
    if "localhost" in origin or "127.0.0.1" in origin:
        return "https://www.q-stock.cn"
    return origin


def rank_limit() -> int:
    raw = os.environ.get("SITEMAP_RANK_LIMIT", "120")
    try:
        n = int(raw)
    except ValueError:
        n = 120
    return min(400, max(30, n))


def _seed(market: str) -> list[str]:
    if market == "hk":
        return list(POPULAR_HK)
    if market == "cn":
        return list(POPULAR_CN)
    if market == "crypto":
        return list(POPULAR_CRYPTO)
    return list(POPULAR_STOCKS)


def _is_ticker(market: str, symbol: str) -> bool:
    if not symbol or re.search(r"[^\x20-\x7E]", symbol):
        return False
    if market == "crypto":
        return bool(re.match(r"^[A-Z0-9]{2,20}$", symbol))
    if market == "hk":
        return bool(re.match(r"^\d{5}$", symbol))
    if market == "cn":
        return bool(re.match(r"^\d{6}\.(SH|SZ|BJ)$", symbol))
    return bool(re.match(r"^[A-Z0-9.\-]{1,16}$", symbol))


async def _symbols_from_db(db: AsyncSession, market: str) -> set[str]:
    out: set[str] = set()
    try:
        queries = [
            select(WatchlistItem.symbol)
            .where(WatchlistItem.assetType == market)
            .distinct()
            .limit(400),
            select(PriceAlert.symbol)
            .where(PriceAlert.assetType == market)
            .distinct()
            .limit(400),
            select(PaperPosition.symbol)
            .where(PaperPosition.assetType == market)
            .distinct()
            .limit(400),
            select(PaperOrder.symbol)
            .where(PaperOrder.assetType == market, PaperOrder.status == "filled")
            .distinct()
            .limit(400),
        ]
        for stmt in queries:
            res = await db.execute(stmt)
            for (sym,) in res.all():
                n = normalize_symbol(str(sym), market)
                if n and _is_ticker(market, n):
                    out.add(n)
    except Exception as exc:  # noqa: BLE001
        log.warning("[seo] DB symbol merge failed (%s): %s", market, exc)
    return out


async def _symbols_from_ranks(market: str) -> set[str]:
    if market == "crypto":
        return set()
    out: set[str] = set()
    try:
        limit = rank_limit()
        data = await content_svc.resolve_ranks(market, limit, hot_limit=limit)
        boards = data.get("boards") or {}
        for key in ("hot", "gainers", "losers"):
            for q in boards.get(key) or []:
                if not isinstance(q, dict):
                    continue
                n = normalize_symbol(str(q.get("symbol") or ""), market)
                if n and _is_ticker(market, n):
                    out.add(n)
    except Exception as exc:  # noqa: BLE001
        log.warning("[seo] ranks failed (%s): %s", market, exc)
    return out


async def resolve_symbols_for_market(
    db: AsyncSession, market: str
) -> list[str]:
    merged: set[str] = set()
    ranks = await _symbols_from_ranks(market)
    merged |= ranks
    merged |= await _symbols_from_db(db, market)
    for s in _seed(market):
        n = normalize_symbol(s, market)
        if n and _is_ticker(market, n):
            merged.add(n)
    cap = rank_limit()
    out = sorted(merged)[:cap]
    log.info(
        "[seo] symbols %s=%s (ranks=%s total_merged=%s cap=%s)",
        market,
        len(out),
        len(ranks),
        len(merged),
        cap,
    )
    return out


def _urlset(urls: list[str]) -> str:
    body = "\n".join(f"  <url><loc>{escape(u)}</loc></url>" for u in urls)
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{body}\n"
        "</urlset>\n"
    )


def _index(child_locs: list[str]) -> str:
    body = "\n".join(
        f"  <sitemap><loc>{escape(loc)}</loc></sitemap>" for loc in child_locs
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{body}\n"
        "</sitemapindex>\n"
    )


async def write_daily_sitemaps(db: AsyncSession, out_dir: Path, day: str) -> None:
    origin = seo_origin()
    out_dir.mkdir(parents=True, exist_ok=True)
    day_dir = out_dir / day
    day_dir.mkdir(parents=True, exist_ok=True)

    static_paths = ["/", "/en", "/zh-CN", "/zh-TW", "/markets", "/learn"]
    static_urls = [f"{origin}{p}" if p != "/" else f"{origin}/" for p in static_paths]
    child_names: list[str] = ["sitemap-static.xml"]

    (out_dir / "sitemap-static.xml").write_text(_urlset(static_urls), encoding="utf-8")
    (day_dir / "sitemap-static.xml").write_text(_urlset(static_urls), encoding="utf-8")

    for market in MARKETS:
        symbols = await resolve_symbols_for_market(db, market)
        urls = [f"{origin}/symbol/{market}/{sym}" for sym in symbols]
        name = f"sitemap-{market}.xml"
        child_names.append(name)
        xml = _urlset(urls)
        (out_dir / name).write_text(xml, encoding="utf-8")
        (day_dir / name).write_text(xml, encoding="utf-8")

    index_locs = [
        f"{origin}/sitemap/{n.replace('sitemap-', '').replace('.xml', '')}.xml"
        for n in child_names
    ]
    index_xml = _index(index_locs)
    (out_dir / "sitemap.xml").write_text(index_xml, encoding="utf-8")
    (day_dir / "sitemap.xml").write_text(index_xml, encoding="utf-8")
    (out_dir / ".seo-sitemap-day").write_text(f"{day}:{LAYOUT}\n", encoding="utf-8")
    log.info(
        "[seo] wrote sitemap day=%s origin=%s files=%s",
        day,
        origin,
        ",".join(child_names),
    )
