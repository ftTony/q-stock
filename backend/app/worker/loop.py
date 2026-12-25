"""Worker main loop: tick + optional quote-ws + Kafka strategy consumer."""

from __future__ import annotations

import asyncio
import logging

from app.core.settings import get_settings
from app.messaging.kafka_consumer import run_consumer_loop
from app.messaging.kafka_producer import start_producer, stop_producer
from app.messaging.strategy_jobs import handle_strategy_message
from app.strategy.jobs.lab_tick import tick_strategy_lab_reports
from app.strategy.jobs.mining_tick import tick_strategy_mining
from app.strategy.jobs.replay_tick import tick_strategy_replays
from app.worker.alerts_tick import tick_alerts
from app.worker.config import poll_interval_seconds
from app.worker.digest_tick import tick_watchlist_digest
from app.worker.paper_tick import tick_paper_orders
from app.worker.push_tick import tick_watchlist_close_push
from app.worker.quote_ws import run_quote_ws_server
from app.worker.ranks_tick import tick_ranks
from app.worker.sitemap_tick import tick_seo_sitemap

log = logging.getLogger(__name__)


async def _safe(name: str, coro) -> None:  # type: ignore[no-untyped-def]
    try:
        await coro
    except Exception as exc:  # noqa: BLE001
        log.error("[worker] %s failed: %s", name, exc)


async def tick_once(*, include_strategy_scan: bool) -> None:
    await _safe("alerts", tick_alerts())
    await _safe("paper", tick_paper_orders())
    if include_strategy_scan:
        await _safe("strategy-replay", tick_strategy_replays(2))
        await _safe("strategy-lab", tick_strategy_lab_reports(1))
        await _safe("strategy-mining", tick_strategy_mining(1))
    await _safe("digest", tick_watchlist_digest())
    await _safe("close-push", tick_watchlist_close_push())
    await _safe("ranks", tick_ranks())
    await _safe("sitemap", tick_seo_sitemap())


async def run_worker() -> None:
    settings = get_settings()
    interval = poll_interval_seconds()
    kafka_on = settings.kafka_enabled
    scan_every = max(1, int(settings.kafka_scan_every_n_ticks or 5))
    log.info(
        "[worker] started interval=%.1fs kafka=%s scan_every=%s",
        interval,
        kafka_on,
        scan_every if kafka_on else 1,
    )

    await start_producer()
    stop_event = asyncio.Event()
    ws_task = asyncio.create_task(run_quote_ws_server(), name="quote-ws")
    kafka_task = asyncio.create_task(
        run_consumer_loop(handle_strategy_message, stop_event=stop_event),
        name="kafka-strategy",
    )
    tick_n = 0
    try:
        while True:
            tick_n += 1
            include_scan = (not kafka_on) or (tick_n % scan_every == 0)
            await tick_once(include_strategy_scan=include_scan)
            await asyncio.sleep(interval)
    finally:
        stop_event.set()
        kafka_task.cancel()
        ws_task.cancel()
        for t in (kafka_task, ws_task):
            try:
                await t
            except asyncio.CancelledError:
                pass
        await stop_producer()
