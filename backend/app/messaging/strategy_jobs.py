"""Publish / handle strategy job Kafka messages."""

from __future__ import annotations

import logging
from typing import Any

from app.messaging.envelope import (
    StrategyKind,
    TOPIC_BY_KIND,
    TOPIC_COMPLETED,
    build_strategy_completed,
    build_strategy_requested,
    parse_strategy_job,
)
from app.messaging.kafka_producer import publish

log = logging.getLogger(__name__)


async def publish_strategy_job(kind: StrategyKind, job_id: str) -> bool:
    topic = TOPIC_BY_KIND[kind]
    payload = build_strategy_requested(kind=kind, job_id=job_id)
    ok = await publish(topic, payload, key=job_id)
    if ok:
        log.info("[kafka] produced %s job_id=%s", topic, job_id)
    return ok


async def publish_strategy_completed(
    kind: StrategyKind, job_id: str, status: str
) -> bool:
    payload = build_strategy_completed(kind=kind, job_id=job_id, status=status)
    return await publish(TOPIC_COMPLETED, payload, key=job_id)


async def handle_strategy_message(topic: str, data: dict[str, Any]) -> None:
    parsed = parse_strategy_job(data)
    if not parsed:
        log.warning("[kafka] ignore invalid strategy payload topic=%s", topic)
        return
    kind, job_id = parsed
    expected = TOPIC_BY_KIND[kind]
    if topic != expected:
        log.warning(
            "[kafka] topic/kind mismatch topic=%s kind=%s", topic, kind
        )

    if kind == "replay":
        from app.strategy.jobs.replay_tick import run_strategy_replay_job

        await run_strategy_replay_job(job_id)
    elif kind == "lab":
        from app.strategy.jobs.lab_tick import run_lab_report_job

        await run_lab_report_job(job_id)
    else:
        from app.strategy.jobs.mining_tick import run_mining_job

        await run_mining_job(job_id)

    await publish_strategy_completed(kind, job_id, "processed")
