"""AI feature builders: analyze / review / chart-read / compare / scenario."""

from __future__ import annotations

import json
import logging
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.ids import new_id
from app.models.ai import ReviewNote
from app.models.paper import PaperAccount, PaperPosition
from app.services import ai_config as ai_cfg
from app.services import ai_guardrails as guards
from app.services import ai_llm
from app.services.ai_context import build_symbol_snapshot, fetch_candle_features
from app.services.market import content as content_svc
from app.services.market.facade import get_quote
from app.services.review_process import build_process_summary

log = logging.getLogger(__name__)


def _truncate(s: str | None, max_n: int) -> str:
    if not s:
        return ""
    t = " ".join(str(s).split())
    return t if len(t) <= max_n else f"{t[:max_n]}…"


def _str_list(v: Any, max_n: int = 8) -> list[str]:
    if not isinstance(v, list):
        return []
    out: list[str] = []
    for item in v:
        s = str(item).strip()
        if s:
            out.append(s)
        if len(out) >= max_n:
            break
    return out


async def analyze_trend(
    db: AsyncSession,
    *,
    user_id: str,
    symbol: str,
    asset_type: str,
    locale: str = "en",
) -> dict[str, Any]:
    disclaimer = guards.analyze_disclaimer(locale)
    config = await ai_cfg.resolve_ai_config(db, user_id)
    if not config:
        msg = {
            "zh-CN": "未配置 AI：请在设置中填写 API Key，或由管理员配置服务器 DEEPSEEK_API_KEY",
            "zh-TW": "未配置 AI：請在設定中填寫 API Key，或由管理員配置伺服器 DEEPSEEK_API_KEY",
            "en": "AI is not configured. Add an API key in Settings, or set DEEPSEEK_API_KEY on the server.",
        }.get(locale) or "AI is not configured."
        return {
            "available": False,
            "message": msg,
            "degraded": False,
            "disclaimer": disclaimer,
        }

    degraded = False
    quote = None
    try:
        quote = await get_quote(symbol, asset_type)
    except Exception:  # noqa: BLE001
        degraded = True

    news_payload: list[dict[str, Any]] = []
    try:
        news_res = await content_svc.resolve_news(
            symbol=symbol, asset_type=asset_type, limit=12, locale=locale
        )
        for n in (news_res.get("news") or [])[:12]:
            if not isinstance(n, dict):
                continue
            news_payload.append(
                {
                    "headline": _truncate(n.get("headline") or n.get("title"), 160),
                    "summary": _truncate(n.get("summary") or n.get("description"), 220),
                    "source": n.get("source"),
                }
            )
    except Exception:  # noqa: BLE001
        degraded = True

    earnings: dict[str, Any] = {"surprises": [], "upcoming": [], "recent": []}
    if asset_type == "stock":
        try:
            er = await content_svc.resolve_earnings(symbol, asset_type)
            earnings["surprises"] = (er.get("surprises") or er.get("earnings") or [])[:8]
        except Exception:  # noqa: BLE001
            degraded = True

    context = {
        "symbol": symbol.upper(),
        "assetType": asset_type,
        "quote": (
            {
                "price": quote.get("price"),
                "change": quote.get("change"),
                "percentChange": quote.get("percentChange"),
            }
            if isinstance(quote, dict)
            else None
        ),
        "news": news_payload,
        "earningsSurprises": earnings["surprises"],
    }
    sources_used = {
        "news": len(news_payload),
        "earnings": len(earnings["surprises"]),
        "metrics": 0,
        "hasQuote": bool(quote),
    }
    system = (
        "You are a cautious equity/crypto market analyst. Analyze near-term price trend "
        "using ONLY the provided news, earnings, and quote data. Do not invent facts. "
        f'If data is sparse, lower confidence and prefer "neutral". '
        f"Write summary, drivers, and risks in {guards.lang_label(locale)}. "
        "Respond with JSON keys: bias (bullish|neutral|bearish), confidence (0-1), "
        "horizon (short|medium), summary (string), drivers (string[]), risks (string[])."
    )
    user = (
        f"Analyze trend for {symbol} ({asset_type}).\n\nDATA:\n{json.dumps(context, ensure_ascii=False)}"
    )
    try:
        obj = await ai_llm.generate_json(config, system=system, user=user, temperature=0.35)
        bias = obj.get("bias")
        if bias not in {"bullish", "neutral", "bearish"}:
            bias = "neutral"
        horizon = obj.get("horizon")
        if horizon not in {"short", "medium"}:
            horizon = "short"
        conf = float(obj.get("confidence") or 0)
        analysis = {
            "bias": bias,
            "confidence": max(0.0, min(1.0, conf)),
            "horizon": horizon,
            "summary": _truncate(str(obj.get("summary") or "—"), 800),
            "drivers": _str_list(obj.get("drivers"), 8),
            "risks": _str_list(obj.get("risks"), 8),
            "sourcesUsed": sources_used,
        }
        return {
            "available": True,
            "analysis": analysis,
            "degraded": degraded,
            "disclaimer": disclaimer,
        }
    except Exception as exc:  # noqa: BLE001
        log.warning("analyze_trend failed: %s", exc)
        return {
            "available": False,
            "message": str(exc) or "AI analysis failed",
            "degraded": True,
            "disclaimer": disclaimer,
        }


async def build_trade_review(
    db: AsyncSession,
    *,
    user_id: str,
    period: str,
    locale: str = "en",
    save: bool = True,
) -> dict[str, Any]:
    config = await ai_cfg.resolve_ai_config(db, user_id)
    if not config:
        raise AppError(
            "AI is not configured",
            code="AI_NOT_CONFIGURED",
            status_code=503,
            details={"disclaimer": guards.ai_disclaimer(locale)},
        )
    process = await build_process_summary(db, user_id=user_id, period=period)
    system = guards.calm_market_system_prompt(
        locale=locale,
        extra=(
            "This is a paper-trading process review. Focus on process: chase/FOMO, revenge trading, "
            "oversizing, ignoring invalidation, missing strategy tags. emotionFlags summarize "
            "user-selected tags — never diagnose the user. Do not recommend real trades. "
            "Respond with JSON: whatWentWell, whatToImprove, emotionFlags, nextChecklist (string[]), summary (string)."
        ),
    )
    user = json.dumps(
        {
            "period": period,
            "since": process.get("since"),
            "processSummary": process.get("summary"),
            "fills": (process.get("fills") or [])[:40],
            "openPositions": process.get("positions"),
            "cash": (process.get("summary") or {}).get("cash"),
        },
        ensure_ascii=False,
        default=str,
    )
    obj = await ai_llm.generate_json(config, system=system, user=user, temperature=0.4)
    content = {
        "whatWentWell": _str_list(obj.get("whatWentWell")),
        "whatToImprove": _str_list(obj.get("whatToImprove")),
        "emotionFlags": _str_list(obj.get("emotionFlags")),
        "nextChecklist": _str_list(obj.get("nextChecklist")),
        "summary": str(obj.get("summary") or "").strip() or "—",
    }
    order_ids = [str(f.get("id")) for f in (process.get("fills") or []) if f.get("id")]
    note_id = None
    if save:
        note = ReviewNote(
            id=new_id(),
            userId=user_id,
            period=period,
            content=content,
            sourceOrderIds=order_ids,
        )
        db.add(note)
        await db.commit()
        await db.refresh(note)
        note_id = note.id
    return {
        **content,
        "period": period,
        "orderIds": order_ids,
        "disclaimer": guards.ai_disclaimer(locale),
        "noteId": note_id,
    }


async def read_chart(
    db: AsyncSession,
    *,
    user_id: str,
    symbol: str,
    asset_type: str,
    locale: str = "en",
    from_ms: float | None = None,
    to_ms: float | None = None,
) -> dict[str, Any]:
    config = await ai_cfg.resolve_ai_config(db, user_id)
    if not config:
        raise AppError("AI is not configured", code="AI_NOT_CONFIGURED", status_code=503)
    features = await fetch_candle_features(
        symbol=symbol, asset_type=asset_type, from_ms=from_ms, to_ms=to_ms
    )
    degraded = int(features.get("barCount") or 0) < 20
    system = guards.calm_market_system_prompt(
        locale=locale,
        locked_symbol=symbol,
        locked_asset_type=asset_type,
        extra=(
            "Interpret ONLY the provided candle features. Output JSON: structure (string), "
            "keyLevels (number[]), whatWouldChangeMind (string), notes (string[])."
        ),
    )
    obj = await ai_llm.generate_json(
        config,
        system=system,
        user=f"Chart features for {symbol} ({asset_type}):\n{json.dumps(features)}",
        temperature=0.3,
    )
    levels = []
    for x in obj.get("keyLevels") or []:
        try:
            levels.append(float(x))
        except (TypeError, ValueError):
            continue
        if len(levels) >= 8:
            break
    return {
        "structure": str(obj.get("structure") or "").strip() or "—",
        "keyLevels": levels,
        "whatWouldChangeMind": str(obj.get("whatWouldChangeMind") or "").strip() or "—",
        "notes": _str_list(obj.get("notes"), 6),
        "features": features,
        "disclaimer": guards.ai_disclaimer(locale),
        "degraded": degraded,
    }


async def compare_symbols(
    db: AsyncSession,
    *,
    user_id: str,
    items: list[dict[str, str]],
    locale: str = "en",
) -> dict[str, Any]:
    config = await ai_cfg.resolve_ai_config(db, user_id)
    if not config:
        raise AppError("AI is not configured", code="AI_NOT_CONFIGURED", status_code=503)
    snapshots = []
    for it in items:
        snapshots.append(
            await build_symbol_snapshot(
                symbol=it["symbol"],
                asset_type=it["assetType"],
                include_candles=True,
                news_limit=6,
            )
        )
    degraded = any(s.get("degraded") for s in snapshots)
    system = guards.calm_market_system_prompt(
        locale=locale,
        extra=(
            "Compare the symbols calmly using ONLY provided snapshots. "
            "JSON: overview (string), dimensions ([{name,ranking,note}]), "
            "calmTakeaway (string), risks (string[])."
        ),
    )
    obj = await ai_llm.generate_json(
        config,
        system=system,
        user=json.dumps({"snapshots": snapshots}, ensure_ascii=False, default=str),
        temperature=0.35,
    )
    dims = []
    for d in obj.get("dimensions") or []:
        if not isinstance(d, dict):
            continue
        dims.append(
            {
                "name": str(d.get("name") or ""),
                "ranking": _str_list(d.get("ranking"), 4) or ["—"],
                "note": str(d.get("note") or ""),
            }
        )
        if len(dims) >= 6:
            break
    if len(dims) < 2:
        dims = [
            {"name": "data", "ranking": [i["symbol"] for i in items], "note": "limited"},
            {"name": "risk", "ranking": [i["symbol"] for i in items], "note": "limited"},
        ]
    return {
        "overview": str(obj.get("overview") or "").strip() or "—",
        "dimensions": dims,
        "calmTakeaway": str(obj.get("calmTakeaway") or "").strip() or "—",
        "risks": _str_list(obj.get("risks"), 8) or ["insufficient data"],
        "items": items,
        "sources": [
            {
                "symbol": s["symbol"],
                "news": (s.get("sources") or {}).get("news", 0),
                "candleBars": (s.get("sources") or {}).get("candleBars", 0),
                "hasQuote": (s.get("sources") or {}).get("hasQuote", False),
            }
            for s in snapshots
        ],
        "disclaimer": guards.ai_disclaimer(locale),
        "degraded": degraded,
    }


async def build_scenario(
    db: AsyncSession,
    *,
    user_id: str,
    symbol: str,
    asset_type: str,
    locale: str = "en",
) -> dict[str, Any]:
    config = await ai_cfg.resolve_ai_config(db, user_id)
    if not config:
        raise AppError("AI is not configured", code="AI_NOT_CONFIGURED", status_code=503)
    snap = await build_symbol_snapshot(
        symbol=symbol, asset_type=asset_type, include_candles=True, news_limit=6
    )
    acct = await db.scalar(
        select(PaperAccount).where(
            PaperAccount.userId == user_id, PaperAccount.accountType == "cash"
        )
    )
    pos = await db.scalar(
        select(PaperPosition).where(
            PaperPosition.userId == user_id,
            PaperPosition.accountType == "cash",
            PaperPosition.symbol == symbol.upper(),
            PaperPosition.assetType == asset_type,
        )
    )
    paper = {
        "cashBalance": float(acct.cashBalance) if acct else None,
        "positionQty": float(pos.qty) if pos else None,
        "avgCost": float(pos.avgCost) if pos else None,
    }
    system = guards.calm_market_system_prompt(
        locale=locale,
        locked_symbol=symbol,
        locked_asset_type=asset_type,
        extra=(
            "Produce calm scenario regimes. paperDraft may suggest ONLY limit or stop "
            "(never market) with sizeHintPct ≤ 20. If data is thin, set paperDraft to null. "
            "JSON: regimes ([{name,probability,invalidation,watchLevels}]), "
            "paperDraft (object|null), calmReminder (string)."
        ),
    )
    obj = await ai_llm.generate_json(
        config,
        system=system,
        user=json.dumps(
            {
                "snapshot": {
                    "quote": snap.get("quote"),
                    "candles": snap.get("candles"),
                    "news": (snap.get("news") or [])[:4],
                    "sources": snap.get("sources"),
                },
                "paper": paper,
            },
            ensure_ascii=False,
            default=str,
        ),
        temperature=0.35,
    )
    regimes = []
    for r in obj.get("regimes") or []:
        if not isinstance(r, dict):
            continue
        levels = []
        for x in r.get("watchLevels") or []:
            try:
                levels.append(float(x))
            except (TypeError, ValueError):
                continue
            if len(levels) >= 4:
                break
        try:
            prob = float(r.get("probability") or 0)
        except (TypeError, ValueError):
            prob = 0.0
        regimes.append(
            {
                "name": str(r.get("name") or ""),
                "probability": max(0.0, min(1.0, prob)),
                "invalidation": str(r.get("invalidation") or ""),
                "watchLevels": levels,
            }
        )
        if len(regimes) >= 4:
            break
    if not regimes:
        regimes = [
            {
                "name": "range",
                "probability": 0.5,
                "invalidation": "insufficient data",
                "watchLevels": [],
            }
        ]
    draft = obj.get("paperDraft")
    paper_draft = None
    if isinstance(draft, dict):
        paper_draft = {
            "side": draft.get("side") if draft.get("side") in {"buy", "sell"} else None,
            "type": draft.get("type") if draft.get("type") in {"limit", "stop"} else None,
            "price": draft.get("price"),
            "rationale": str(draft.get("rationale") or ""),
            "sizeHintPct": min(20.0, max(0.0, float(draft.get("sizeHintPct") or 0))),
        }
    return {
        "regimes": regimes,
        "paperDraft": paper_draft,
        "calmReminder": str(obj.get("calmReminder") or "").strip()
        or guards.ai_disclaimer(locale),
        "symbol": symbol.upper(),
        "assetType": asset_type,
        "disclaimer": guards.ai_disclaimer(locale),
    }
