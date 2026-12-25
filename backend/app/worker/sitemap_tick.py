"""Daily sitemap precompute (DB + ranks + seeds)."""

from __future__ import annotations

import logging

from app.core.db import SessionLocal
from app.services.market.session import is_us_midnight_window, us_trade_date
from app.services.seo_sitemap import LAYOUT, write_daily_sitemaps
from app.worker.config import sitemap_dir

log = logging.getLogger(__name__)

_MARKER = ".seo-sitemap-day"


async def tick_seo_sitemap() -> None:
    if not is_us_midnight_window():
        return
    day = us_trade_date()
    out = sitemap_dir()
    try:
        out.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        log.error("[seo] cannot create sitemap dir %s: %s", out, exc)
        return

    marker = out / _MARKER
    expected = f"{day}:{LAYOUT}"
    try:
        if marker.is_file() and marker.read_text(encoding="utf-8").strip() == expected:
            return
    except OSError:
        pass

    try:
        async with SessionLocal() as db:
            await write_daily_sitemaps(db, out, day)
    except Exception as exc:  # noqa: BLE001
        log.error("[seo] sitemap write failed: %s", exc)
