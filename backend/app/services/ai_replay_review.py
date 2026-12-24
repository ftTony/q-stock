"""Educational rule-replay process review via chat completions JSON."""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.services.ai_config import (
    ResolvedAiConfig,
    build_chat_body,
    chat_completions_url,
    extract_chat_text,
    openai_compat_headers,
    resolve_ai_config,
)

log = logging.getLogger(__name__)

_DISCLAIMERS = {
    "zh-CN": "本分析由 AI 根据公开行情与资讯自动生成，仅供参考，不构成投资建议。",
    "zh-TW": "本分析由 AI 根據公開行情與資訊自動生成，僅供參考，不構成投資建議。",
    "en": "AI-generated from public market data. For reference only; not investment advice.",
}


def ai_disclaimer(locale: str = "en") -> str:
    return _DISCLAIMERS.get(locale) or _DISCLAIMERS["en"]


def _lang_label(locale: str) -> str:
    if locale == "zh-TW":
        return "Traditional Chinese (zh-TW)"
    if locale == "zh-CN":
        return "Simplified Chinese (zh-CN)"
    return "English"


def _system_prompt(locale: str) -> str:
    return f"""You are a calm market analyst for Q-Stock (钱力股). Help the user observe and review — never act as a stock tipster.

Rules:
1. Use ONLY data from provided context. Do not invent prices or indicator values.
2. If a field is missing, say so. Prefer "insufficient data" over speculation.
3. Never recommend buying/selling for real brokerage.
4. Prefer structured, concise answers.
5. Write in {_lang_label(locale)}.

This is an educational rule-replay process review. Emphasize path dependency, sample size, and overfitting risk. Do not recommend live trades or promise returns. Tone matches paper-trading review notes. Respond with a single JSON object whose keys are exactly processSummary (string), whatStoodOut (string[]), overfittingRisks (string[]), nextChecklist (string[]). Use [] for empty lists — never null."""


def _coerce_string_list(v: Any) -> list[str]:
    if not isinstance(v, list):
        return []
    out: list[str] = []
    for item in v:
        s = str(item).strip()
        if s:
            out.append(s)
        if len(out) >= 6:
            break
    return out


def _parse_review_json(raw: str) -> dict[str, Any]:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("review is not an object")
    summary = str(data.get("processSummary") or "").strip()
    if not summary:
        raise ValueError("processSummary missing")
    return {
        "processSummary": summary,
        "whatStoodOut": _coerce_string_list(data.get("whatStoodOut")),
        "overfittingRisks": _coerce_string_list(data.get("overfittingRisks")),
        "nextChecklist": _coerce_string_list(data.get("nextChecklist")),
    }


async def _call_llm(config: ResolvedAiConfig, system: str, user: str) -> str:
    url = chat_completions_url(config)
    headers = openai_compat_headers(config)
    body = build_chat_body(config, system=system, user=user, temperature=0.35)
    if config["vendor"] == "gemini" and not config.get("baseUrl"):
        url = f"{url}?key={config['apiKey']}"
    async with httpx.AsyncClient(timeout=60.0) as client:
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


async def build_replay_process_review(
    db: AsyncSession,
    *,
    user_id: str,
    locale: str | None,
    payload: dict[str, Any],
) -> dict[str, Any]:
    loc = locale or "en"
    config = await resolve_ai_config(db, user_id)
    if not config:
        raise AppError(
            "AI is not configured",
            code="AI_NOT_CONFIGURED",
            status_code=503,
            details={"disclaimer": ai_disclaimer(loc)},
        )
    user_msg = json.dumps(
        {
            "task": "rule_replay_process_review",
            "requiredKeys": [
                "processSummary",
                "whatStoodOut",
                "overfittingRisks",
                "nextChecklist",
            ],
            "replay": payload,
        },
        ensure_ascii=False,
    )
    try:
        raw = await _call_llm(config, _system_prompt(loc), user_msg)
        parsed = _parse_review_json(raw)
    except AppError:
        raise
    except Exception as exc:  # noqa: BLE001
        log.warning("ai replay review failed: %s", exc)
        raise AppError(
            str(exc) if str(exc) else "review failed",
            code="AI_REVIEW_FAILED",
            status_code=502,
            details={"disclaimer": ai_disclaimer(loc)},
        ) from exc
    return {**parsed, "disclaimer": ai_disclaimer(loc)}
