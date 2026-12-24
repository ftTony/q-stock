"""Resolve AI vendor config (BYOK then env DeepSeek)."""

from __future__ import annotations

import os
from typing import Any, TypedDict

from sqlalchemy.ext.asyncio import AsyncSession

from app.services.service_creds import load_user_service_creds


class ResolvedAiConfig(TypedDict):
    vendor: str
    apiKey: str
    model: str
    baseUrl: str | None
    source: str  # user | env


def env_ai_config() -> ResolvedAiConfig | None:
    api_key = (os.environ.get("DEEPSEEK_API_KEY") or "").strip()
    if not api_key:
        return None
    base = (os.environ.get("DEEPSEEK_BASE_URL") or "").strip().rstrip("/") or None
    return {
        "vendor": "deepseek",
        "apiKey": api_key,
        "model": (os.environ.get("DEEPSEEK_MODEL") or "").strip() or "deepseek-v4-flash",
        "baseUrl": base,
        "source": "env",
    }


async def resolve_ai_config(
    db: AsyncSession, user_id: str | None = None
) -> ResolvedAiConfig | None:
    if user_id:
        try:
            store = await load_user_service_creds(db, user_id)
            ai = store.get("ai") if isinstance(store, dict) else None
            if isinstance(ai, dict) and ai.get("apiKey") and ai.get("model"):
                return {
                    "vendor": str(ai["vendor"]),
                    "apiKey": str(ai["apiKey"]),
                    "model": str(ai["model"]),
                    "baseUrl": ai.get("baseUrl"),
                    "source": "user",
                }
        except Exception:  # noqa: BLE001
            pass
    return env_ai_config()


async def is_ai_configured(db: AsyncSession, user_id: str | None = None) -> bool:
    return (await resolve_ai_config(db, user_id)) is not None


def chat_completions_url(config: ResolvedAiConfig) -> str:
    vendor = config["vendor"]
    base = config.get("baseUrl")
    if vendor == "deepseek":
        root = (base or "https://api.deepseek.com").rstrip("/")
        return f"{root}/chat/completions"
    if vendor == "openai":
        root = (base or "https://api.openai.com/v1").rstrip("/")
        return f"{root}/chat/completions"
    if vendor == "openai_compat":
        if not base:
            raise ValueError("openai_compat requires baseUrl")
        return f"{base.rstrip('/')}/chat/completions"
    if vendor == "gemini":
        # OpenAI-compatible Gemini proxy if baseUrl set; else Google generateContent
        if base:
            return f"{base.rstrip('/')}/chat/completions"
        model = config["model"]
        return (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent"
        )
    if vendor == "anthropic":
        root = (base or "https://api.anthropic.com").rstrip("/")
        return f"{root}/v1/messages"
    raise ValueError(f"Unsupported AI vendor: {vendor}")


def openai_compat_headers(config: ResolvedAiConfig) -> dict[str, str]:
    vendor = config["vendor"]
    if vendor == "anthropic":
        return {
            "x-api-key": config["apiKey"],
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }
    if vendor == "gemini" and not config.get("baseUrl"):
        return {"content-type": "application/json"}
    return {
        "Authorization": f"Bearer {config['apiKey']}",
        "Content-Type": "application/json",
    }


def build_chat_body(
    config: ResolvedAiConfig,
    *,
    system: str,
    user: str,
    temperature: float = 0.35,
) -> dict[str, Any]:
    vendor = config["vendor"]
    if vendor == "anthropic":
        return {
            "model": config["model"],
            "max_tokens": 2048,
            "temperature": temperature,
            "system": system,
            "messages": [{"role": "user", "content": user}],
        }
    if vendor == "gemini" and not config.get("baseUrl"):
        return {
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": f"{system}\n\n{user}"}],
                }
            ],
            "generationConfig": {
                "temperature": temperature,
                "responseMimeType": "application/json",
            },
        }
    return {
        "model": config["model"],
        "temperature": temperature,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }


def extract_chat_text(config: ResolvedAiConfig, data: dict[str, Any]) -> str:
    vendor = config["vendor"]
    if vendor == "anthropic":
        blocks = data.get("content") or []
        parts = [b.get("text", "") for b in blocks if isinstance(b, dict)]
        return "".join(parts).strip()
    if vendor == "gemini" and not config.get("baseUrl"):
        cands = data.get("candidates") or []
        if not cands:
            return ""
        parts = (((cands[0] or {}).get("content") or {}).get("parts")) or []
        return "".join(str(p.get("text") or "") for p in parts if isinstance(p, dict)).strip()
    choices = data.get("choices") or []
    if not choices:
        return ""
    msg = (choices[0] or {}).get("message") or {}
    return str(msg.get("content") or "").strip()
