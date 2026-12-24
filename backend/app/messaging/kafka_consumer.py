"""Async Kafka consumer loop for strategy job topics."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from app.core.settings import get_settings
from app.messaging.envelope import ALL_REQUEST_TOPICS, decode_envelope

log = logging.getLogger(__name__)

MessageHandler = Callable[[str, dict[str, Any]], Awaitable[None]]


async def run_consumer_loop(
    handler: MessageHandler,
    *,
    topics: tuple[str, ...] = ALL_REQUEST_TOPICS,
    stop_event: asyncio.Event | None = None,
) -> None:
    """Block until cancelled / stop_event. No-op when Kafka disabled."""
    settings = get_settings()
    if not settings.kafka_enabled:
        log.info("[kafka] consumer disabled (no KAFKA_BROKERS)")
        if stop_event:
            await stop_event.wait()
        else:
            while True:
                await asyncio.sleep(3600)
        return

    from aiokafka import AIOKafkaConsumer
    from aiokafka.errors import KafkaError

    consumer = AIOKafkaConsumer(
        *topics,
        bootstrap_servers=settings.kafka_broker_list,
        group_id=settings.kafka_consumer_group,
        client_id=f"{settings.kafka_client_id}-consumer",
        enable_auto_commit=False,
        auto_offset_reset="earliest",
    )
    try:
        await consumer.start()
        log.info(
            "[kafka] consumer started group=%s topics=%s",
            settings.kafka_consumer_group,
            topics,
        )
        while True:
            if stop_event and stop_event.is_set():
                break
            try:
                batch = await consumer.getmany(timeout_ms=1000, max_records=10)
            except asyncio.CancelledError:
                raise
            except KafkaError as exc:
                log.warning("[kafka] poll error: %s", exc)
                await asyncio.sleep(2)
                continue
            for _tp, messages in batch.items():
                for msg in messages:
                    topic = msg.topic
                    data = decode_envelope(msg.value or b"")
                    if not data:
                        log.warning("[kafka] bad envelope topic=%s", topic)
                        continue
                    try:
                        await handler(topic, data)
                    except Exception as exc:  # noqa: BLE001
                        log.exception(
                            "[kafka] handler failed topic=%s: %s", topic, exc
                        )
                        # Do not commit — allow redelivery
                        continue
                    try:
                        await consumer.commit()
                    except Exception as exc:  # noqa: BLE001
                        log.warning("[kafka] commit failed: %s", exc)
    finally:
        try:
            await consumer.stop()
        except Exception as exc:  # noqa: BLE001
            log.warning("[kafka] consumer stop failed: %s", exc)
