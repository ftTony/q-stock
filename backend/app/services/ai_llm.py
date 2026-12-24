"""Shared LLM calls with process-wide concurrency cap (small-host safe)."""

from __future__ import annotations

import asyncio
import json
import logging
import os
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.core.errors import AppError
from app.services.ai_config import (
    ResolvedAiConfig,
    build_chat_body,
    chat_completions_url,
    extract_chat_text,
    openai_compat_headers,
)

log = logging.getLogger(__name__)

_DEFAULT_MAX = 2
_sem: asyncio.Semaphore | None = None
_sem_n: int | None = None


def _max_concurrent() -> int:
    raw = (os.environ.get("AI_MAX_CONCURRENT") or "").strip()
    try:
        n = int(raw) if raw else _DEFAULT_MAX
    except ValueError:
        n = _DEFAULT_MAX
    return max(1, min(n, 4))


def get_ai_semaphore() -> asyncio.Semaphore:
    global _sem, _sem_n
    n = _max_concurrent()
    if _sem is None or _sem_n != n:
        _sem = asyncio.Semaphore(n)
        _sem_n = n
    return _sem


async def acquire_ai_slot(*, wait: bool = False) -> None:
    sem = get_ai_semaphore()
    if wait:
        await sem.acquire()
        return
    try:
        await asyncio.wait_for(sem.acquire(), timeout=0.05)
    except TimeoutError as exc:
        raise AppError(
            "AI service busy",
            code="AI_BUSY",
            status_code=429,
        ) from exc


def release_ai_slot() -> None:
    get_ai_semaphore().release()


class _AiSlot:
    def __init__(self, wait: bool = False) -> None:
        self.wait = wait

    async def __aenter__(self) -> _AiSlot:
        await acquire_ai_slot(wait=self.wait)
        return self

    async def __aexit__(self, *args: object) -> None:
        release_ai_slot()


def ai_slot(*, wait: bool = False) -> _AiSlot:
    return _AiSlot(wait=wait)


def _parse_json_object(raw: str) -> dict[str, Any]:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("expected JSON object")
    return data


async def generate_json(
    config: ResolvedAiConfig,
    *,
    system: str,
    user: str,
    temperature: float = 0.35,
    timeout: float = 60.0,
) -> dict[str, Any]:
    async with ai_slot():
        url = chat_completions_url(config)
        headers = openai_compat_headers(config)
        body = build_chat_body(
            config, system=system, user=user, temperature=temperature
        )
        if config["vendor"] == "gemini" and not config.get("baseUrl"):
            url = f"{url}?key={config['apiKey']}"
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post(url, headers=headers, json=body)
            if res.status_code >= 400:
                raise AppError(
                    f"AI provider error ({res.status_code})",
                    code="AI_PROVIDER_ERROR",
                    status_code=502,
                )
            data = res.json()
        text = extract_chat_text(config, data if isinstance(data, dict) else {})
        if not text:
            raise AppError("Empty AI response", code="AI_EMPTY", status_code=502)
        try:
            return _parse_json_object(text)
        except Exception as exc:  # noqa: BLE001
            raise AppError(
                "Invalid AI JSON",
                code="AI_PARSE_ERROR",
                status_code=502,
            ) from exc


async def stream_text(
    config: ResolvedAiConfig,
    *,
    system: str,
    messages: list[dict[str, str]],
    temperature: float = 0.4,
    timeout: float = 90.0,
) -> AsyncIterator[str]:
    """Yield plain-text deltas (OpenAI-compatible stream)."""
    vendor = config["vendor"]
    if vendor in {"anthropic"} or (vendor == "gemini" and not config.get("baseUrl")):
        # Fallback: one-shot then yield whole text (no native stream port yet).
        user_blob = "\n".join(f"{m['role']}: {m['content']}" for m in messages)
        obj_text = await _oneshot_text(
            config, system=system, user=user_blob, temperature=temperature, timeout=timeout
        )
        yield obj_text
        return

    url = chat_completions_url(config)
    headers = openai_compat_headers(config)
    body: dict[str, Any] = {
        "model": config["model"],
        "temperature": temperature,
        "stream": True,
        "messages": [{"role": "system", "content": system}, *messages],
    }
    async with ai_slot():
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", url, headers=headers, json=body) as res:
                if res.status_code >= 400:
                    raw = await res.aread()
                    raise AppError(
                        f"AI provider error ({res.status_code})",
                        code="AI_PROVIDER_ERROR",
                        status_code=502,
                        details={"body": raw[:200].decode("utf-8", errors="ignore")},
                    )
                async for line in res.aiter_lines():
                    if not line or not line.startswith("data:"):
                        continue
                    payload = line[5:].strip()
                    if payload == "[DONE]":
                        break
                    try:
                        chunk = json.loads(payload)
                    except json.JSONDecodeError:
                        continue
                    choices = chunk.get("choices") or []
                    if not choices:
                        continue
                    delta = (choices[0] or {}).get("delta") or {}
                    content = delta.get("content")
                    if content:
                        yield str(content)


async def _oneshot_text(
    config: ResolvedAiConfig,
    *,
    system: str,
    user: str,
    temperature: float,
    timeout: float,
) -> str:
    async with ai_slot():
        url = chat_completions_url(config)
        headers = openai_compat_headers(config)
        body = build_chat_body(
            config, system=system, user=user, temperature=temperature
        )
        # Text completion (not forced JSON)
        if config["vendor"] not in {"anthropic"} and not (
            config["vendor"] == "gemini" and not config.get("baseUrl")
        ):
            body.pop("response_format", None)
        if config["vendor"] == "gemini" and not config.get("baseUrl"):
            url = f"{url}?key={config['apiKey']}"
            body.get("generationConfig", {}).pop("responseMimeType", None)
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.post(url, headers=headers, json=body)
            if res.status_code >= 400:
                raise AppError(
                    f"AI provider error ({res.status_code})",
                    code="AI_PROVIDER_ERROR",
                    status_code=502,
                )
            data = res.json()
        text = extract_chat_text(config, data if isinstance(data, dict) else {})
        if not text:
            raise AppError("Empty AI response", code="AI_EMPTY", status_code=502)
        return text
