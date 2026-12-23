"""Replay evidence pack attached to successful replay / lab results."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

EVIDENCE_VERSION = 1

DEFAULT_DISCLAIMER = (
    "Educational rule replay on historical daily closes. "
    "Past results are not future performance."
)


def build_replay_evidence(
    *,
    symbol: str,
    asset_type: str,
    range_from: datetime | str,
    range_to: datetime | str,
    slip_bps: int,
    initial_cash: float,
    bar_count: int,
    adjust: str = "forward",
    fill: str = "signal_close",
    max_bars: int = 800,
    generated_at: datetime | None = None,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Structured evidence pack (camelCase keys for frontend parity)."""
    now = generated_at or datetime.now(timezone.utc)
    pack: dict[str, Any] = {
        "version": EVIDENCE_VERSION,
        "symbol": symbol.upper(),
        "assetType": asset_type,
        "rangeFrom": _iso(range_from),
        "rangeTo": _iso(range_to),
        "adjust": adjust,
        "fill": fill,
        "slipBps": slip_bps,
        "initialCash": initial_cash,
        "barCount": bar_count,
        "maxBars": max_bars,
        "longOnly": True,
        "generatedAt": now.isoformat().replace("+00:00", "Z"),
        "disclaimer": DEFAULT_DISCLAIMER,
    }
    if extra:
        pack.update(extra)
    return pack


def attach_evidence(result: dict[str, Any], evidence: dict[str, Any]) -> dict[str, Any]:
    out = dict(result)
    out["evidence"] = evidence
    # Keep legacy assumptions blob for older UI readers.
    out["assumptions"] = {
        "fill": evidence.get("fill", "signal_close"),
        "slipBps": evidence.get("slipBps"),
        "initialCash": evidence.get("initialCash"),
        "barCount": evidence.get("barCount"),
        "longOnly": True,
        "disclaimer": evidence.get("disclaimer", DEFAULT_DISCLAIMER),
    }
    return out


def _iso(value: datetime | str) -> str:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat().replace("+00:00", "Z")
    return str(value)
