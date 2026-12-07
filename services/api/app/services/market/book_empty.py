"""Classify soft-empty / upstream-connect failures for depth/trades/capital/short."""

from __future__ import annotations

import re

_EMPTY_RE = re.compile(
    r"\bNo depth\b|\bNo trades\b|\bNo short data\b|\bNo capital data\b",
    re.I,
)
_CONNECT_RE = re.compile(
    r"client error \(Connect\)|error sending request for url",
    re.I,
)


def is_expected_empty_book_message(msg: str) -> bool:
    return bool(_EMPTY_RE.search(msg or ""))


def is_upstream_connect_message(msg: str) -> bool:
    return bool(_CONNECT_RE.search(msg or ""))


def empty_reason(msg: str) -> str:
    """Return `empty_book` | `upstream` for REST clients."""
    if is_upstream_connect_message(msg):
        return "upstream"
    return "empty_book"
