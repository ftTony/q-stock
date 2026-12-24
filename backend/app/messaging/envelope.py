"""JSON message envelope for Kafka strategy jobs."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Literal

from app.core.ids import new_id

SCHEMA_VERSION = 1

StrategyKind = Literal["replay", "lab", "mining"]

TOPIC_BY_KIND: dict[StrategyKind, str] = {
    "replay": "strategy.replay.requested",
    "lab": "strategy.lab.requested",
    "mining": "strategy.mining.requested",
}

TOPIC_COMPLETED = "strategy.job.completed"

ALL_REQUEST_TOPICS = tuple(TOPIC_BY_KIND.values())


def build_strategy_requested(
    *,
    kind: StrategyKind,
    job_id: str,
    event_id: str | None = None,
) -> dict[str, Any]:
    return {
        "event_id": event_id or new_id(),
        "occurred_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "schema_version": SCHEMA_VERSION,
        "job_id": job_id,
        "kind": kind,
    }


def build_strategy_completed(
    *,
    kind: StrategyKind,
    job_id: str,
    status: str,
) -> dict[str, Any]:
    return {
        "event_id": new_id(),
        "occurred_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "schema_version": SCHEMA_VERSION,
        "job_id": job_id,
        "kind": kind,
        "status": status,
    }


def encode_envelope(payload: dict[str, Any]) -> bytes:
    return json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def decode_envelope(raw: bytes | str) -> dict[str, Any] | None:
    try:
        if isinstance(raw, bytes):
            text = raw.decode("utf-8")
        else:
            text = raw
        data = json.loads(text)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def parse_strategy_job(data: dict[str, Any]) -> tuple[StrategyKind, str] | None:
    kind = data.get("kind")
    job_id = data.get("job_id")
    if kind not in TOPIC_BY_KIND or not isinstance(job_id, str) or not job_id.strip():
        return None
    return kind, job_id.strip()  # type: ignore[return-value]
