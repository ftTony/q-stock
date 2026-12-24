"""Kafka envelope + producer no-op when brokers unset."""

from __future__ import annotations

import asyncio

from app.messaging.envelope import (
    TOPIC_BY_KIND,
    build_strategy_requested,
    decode_envelope,
    encode_envelope,
    parse_strategy_job,
)
from app.messaging.kafka_producer import publish
from app.messaging.strategy_jobs import publish_strategy_job


def test_envelope_round_trip() -> None:
    payload = build_strategy_requested(kind="replay", job_id="job_1")
    assert payload["kind"] == "replay"
    assert payload["job_id"] == "job_1"
    assert payload["schema_version"] == 1
    assert "event_id" in payload
    raw = encode_envelope(payload)
    back = decode_envelope(raw)
    assert back is not None
    assert parse_strategy_job(back) == ("replay", "job_1")


def test_topic_map() -> None:
    assert TOPIC_BY_KIND["lab"] == "strategy.lab.requested"
    assert TOPIC_BY_KIND["mining"] == "strategy.mining.requested"


def test_decode_bad_payload() -> None:
    assert decode_envelope(b"not-json") is None
    assert parse_strategy_job({"kind": "replay"}) is None


def test_publish_noop_without_brokers(monkeypatch) -> None:
    from app.core import settings as settings_mod

    monkeypatch.setenv("KAFKA_BROKERS", "")
    settings_mod.get_settings.cache_clear()

    async def _run() -> None:
        assert await publish("strategy.replay.requested", {"job_id": "x"}) is False
        assert await publish_strategy_job("replay", "x") is False

    try:
        asyncio.run(_run())
    finally:
        settings_mod.get_settings.cache_clear()
