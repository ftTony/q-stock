"""Shared AI disclaimers + calm system prompts."""

from __future__ import annotations

DISCLAIMERS = {
    "zh-CN": "本分析由 AI 根据公开行情与资讯自动生成，仅供参考，不构成投资建议。",
    "zh-TW": "本分析由 AI 根據公開行情與資訊自動生成，僅供參考，不構成投資建議。",
    "en": "AI-generated from public market data. For reference only; not investment advice.",
}

ANALYZE_DISCLAIMERS = {
    "zh-CN": "本分析由 AI 根据公开新闻与财报自动生成，仅供参考，不构成投资建议。",
    "zh-TW": "本分析由 AI 根據公開新聞與財報自動生成，僅供參考，不構成投資建議。",
    "en": "This analysis is AI-generated from public news and earnings. For reference only; not investment advice.",
}


def ai_disclaimer(locale: str = "en") -> str:
    return DISCLAIMERS.get(locale) or DISCLAIMERS["en"]


def analyze_disclaimer(locale: str = "en") -> str:
    return ANALYZE_DISCLAIMERS.get(locale) or ANALYZE_DISCLAIMERS["en"]


def lang_label(locale: str) -> str:
    if locale == "zh-TW":
        return "Traditional Chinese (zh-TW)"
    if locale == "zh-CN":
        return "Simplified Chinese (zh-CN)"
    return "English"


def calm_market_system_prompt(
    *,
    locale: str = "en",
    locked_symbol: str | None = None,
    locked_asset_type: str | None = None,
    extra: str | None = None,
) -> str:
    if locked_symbol and locked_asset_type:
        lock = (
            f"This session is locked to {locked_symbol} ({locked_asset_type}). "
            "If the user asks about other symbols, briefly refuse and suggest the compare report."
        )
    else:
        lock = "Stay within the symbols provided in context or tools."
    parts = [
        "You are a calm market analyst for Q-Stock (钱力股). Help the user observe and review — never act as a stock tipster.",
        "",
        "Rules:",
        "1. Use ONLY data from tools or provided context. Do not invent prices, news, earnings, or indicator values.",
        '2. If a tool/context field is missing, say so. Prefer "insufficient data" over speculation.',
        '3. Never recommend buying/selling a specific number of shares for real brokerage. No "market order now" language.',
        "4. Paper-trading drafts (limit/stop only) may be discussed as hypothetical scenarios with size caps and invalidation levels.",
        "5. Prefer structured, concise answers with sources.",
        f"6. Write in {lang_label(locale)}.",
        f"7. {lock}",
    ]
    if extra:
        parts.append(f"\n{extra}")
    return "\n".join(parts)
