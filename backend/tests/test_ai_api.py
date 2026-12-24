"""Unit tests for AI guardrails, LLM concurrency, and feature helpers."""

from __future__ import annotations

import pytest

from app.services import ai_guardrails as guards
from app.services import ai_llm


def test_ai_disclaimer_locales() -> None:
    assert "投资建议" in guards.ai_disclaimer("zh-CN")
    assert "investment advice" in guards.ai_disclaimer("en").lower()


def test_calm_prompt_locks_symbol() -> None:
    p = guards.calm_market_system_prompt(
        locale="en", locked_symbol="AAPL", locked_asset_type="stock"
    )
    assert "AAPL" in p
    assert "stock" in p


def test_ai_max_concurrent_clamped(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AI_MAX_CONCURRENT", "99")
    assert ai_llm._max_concurrent() == 4  # noqa: SLF001
    monkeypatch.setenv("AI_MAX_CONCURRENT", "1")
    assert ai_llm._max_concurrent() == 1  # noqa: SLF001


def test_parse_json_object_fenced() -> None:
    raw = '```json\n{"a": 1}\n```'
    assert ai_llm._parse_json_object(raw) == {"a": 1}  # noqa: SLF001
