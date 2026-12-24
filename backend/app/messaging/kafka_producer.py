"""Shared async Kafka producer (no-op when brokers unset)."""

from __future__ import annotations

import logging
from typing import Any

from app.core.settings import get_settings
from app.messaging.envelope import encode_envelope

log = logging.getLogger(__name__)

_producer: Any | None = None
_started = False


async def start_producer() -> None:
    global _producer, _started
    settings = get_settings()
    if not settings.kafka_enabled:
        return
    if _started and _producer is not None:
        return
    try:
        from aiokafka import AIOKafkaProducer

        _producer = AIOKafkaProducer(
            bootstrap_servers=settings.kafka_broker_list,
            client_id=settings.kafka_client_id,
            acks=1,
        )
        await _producer.start()
        _started = True
        log.info("[kafka] producer started brokers=%s", settings.kafka_broker_list)
    except Exception as exc:  # noqa: BLE001
        log.warning("[kafka] producer start failed: %s", exc)
        _producer = None
        _started = False


async def stop_producer() -> None:
    global _producer, _started
    if _producer is None:
        return
    try:
        await _producer.stop()
    except Exception as exc:  # noqa: BLE001
        log.warning("[kafka] producer stop failed: %s", exc)
    _producer = None
    _started = False


async def publish(topic: str, payload: dict[str, Any], *, key: str | None = None) -> bool:
    """Publish JSON envelope. Returns False on skip/failure (never raises)."""
    settings = get_settings()
    if not settings.kafka_enabled:
        return False
    try:
        if _producer is None:
            await start_producer()
        if _producer is None:
            return False
        key_raw = key or (
            payload.get("job_id") if isinstance(payload.get("job_id"), str) else None
        )
        await _producer.send_and_wait(
            topic,
            encode_envelope(payload),
            key=key_raw.encode("utf-8") if key_raw else None,
        )
        return True
    except Exception as exc:  # noqa: BLE001
        log.warning("[kafka] publish %s failed: %s", topic, exc)
        return False
