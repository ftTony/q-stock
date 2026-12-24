"""Strategy lab tails: basket / compare / param-grid / lab-reports / share / ai-review."""

from __future__ import annotations

import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.api.v1.strategies import serialize_replay
from app.core.db import get_db
from app.core.errors import AppError
from app.core.ids import new_id
from app.models.strategy import Strategy, StrategyLabReport, StrategyReplay
from app.models.user import User
from app.services import ai_config as ai_cfg
from app.services import ai_quota
from app.services import ai_replay_review as review_svc
from app.services import replay_quota as quota
from app.strategy.tunable_params import list_tunable_params, parse_param_values

router = APIRouter(dependencies=[Depends(enforce_rate_limit)])

ASSET_TYPES = {"stock", "hk", "crypto", "cn"}


def create_share_token() -> str:
    return secrets.token_hex(16)


def serialize_lab_report(r: StrategyLabReport, *, public: bool = False) -> dict:
    base = {
        "id": r.id,
        "kind": r.kind,
        "cost": r.cost,
        "request": r.request,
        "status": r.status,
        "result": r.result,
        "error": r.error,
        "createdAt": r.createdAt,
        "updatedAt": r.updatedAt,
        "shared": bool(r.shareToken),
    }
    if public:
        return base
    return {**base, "userId": r.userId, "shareToken": r.shareToken}


class BasketBody(BaseModel):
    strategyId: str = Field(min_length=1)
    symbols: list[str] = Field(min_length=2, max_length=10)
    assetType: str
    rangeFrom: str
    rangeTo: str
    slipBps: float | None = Field(default=None, ge=0, le=50)
    initialCash: float | None = Field(default=None, ge=1000, le=1_000_000)


class CompareBody(BaseModel):
    strategyIdA: str = Field(min_length=1)
    strategyIdB: str = Field(min_length=1)
    symbol: str = Field(min_length=1, max_length=20)
    assetType: str
    rangeFrom: str
    rangeTo: str
    slipBps: float | None = Field(default=None, ge=0, le=50)
    initialCash: float | None = Field(default=None, ge=1000, le=1_000_000)


class ParamGridBody(BaseModel):
    paramId: str = Field(min_length=1, max_length=40)
    values: list[float] = Field(min_length=2, max_length=5)
    symbol: str = Field(min_length=1, max_length=20)
    assetType: str
    rangeFrom: str
    rangeTo: str
    slipBps: float | None = Field(default=None, ge=0, le=50)
    initialCash: float | None = Field(default=None, ge=1000, le=1_000_000)


class ShareBody(BaseModel):
    revoke: bool | None = None


class AiReviewBody(BaseModel):
    locale: str | None = Field(default=None, max_length=12)


async def _create_lab_report(
    db: AsyncSession,
    *,
    user_id: str,
    kind: str,
    cost: int,
    request: dict,
    queued_status: int = 429,
) -> dict:
    q = await quota.assert_replay_quota(db, user_id, cost)
    if await quota.has_active_replay_work(db, user_id):
        raise AppError(
            "A replay or lab job is already queued",
            code="queued",
            status_code=queued_status,
        )
    now = datetime.now(timezone.utc)
    report = StrategyLabReport(
        id=new_id(),
        userId=user_id,
        kind=kind,
        cost=cost,
        request=request,
        status="pending",
        createdAt=now,
        updatedAt=now,
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    from app.messaging.strategy_jobs import publish_strategy_job

    await publish_strategy_job("lab", report.id)
    return {
        "report": serialize_lab_report(report),
        "quota": {"used": q["used"] + cost, "limit": q["limit"]},
    }


@router.post("/strategies/basket", status_code=201)
async def enqueue_basket(
    body: BasketBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if body.assetType not in ASSET_TYPES:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    symbols = []
    seen: set[str] = set()
    for s in body.symbols:
        u = s.upper().strip()
        if not u or u in seen:
            continue
        seen.add(u)
        symbols.append(u)
        if len(symbols) >= 10:
            break
    if len(symbols) < 2:
        raise AppError("Need 2–10 distinct symbols", code="VALIDATION_ERROR", status_code=400)
    range_from, range_to = quota.parse_range_dates(body.rangeFrom, body.rangeTo)
    strat = await db.execute(
        select(Strategy).where(
            Strategy.id == body.strategyId,
            or_(Strategy.isTemplate.is_(True), Strategy.userId == user.id),
        )
    )
    if strat.scalar_one_or_none() is None:
        raise AppError("Strategy not found", code="NOT_FOUND", status_code=404)
    return await _create_lab_report(
        db,
        user_id=user.id,
        kind="basket",
        cost=len(symbols),
        request={
            "strategyId": body.strategyId,
            "symbols": symbols,
            "assetType": body.assetType,
            "rangeFrom": range_from.isoformat().replace("+00:00", "Z"),
            "rangeTo": range_to.isoformat().replace("+00:00", "Z"),
            "slipBps": body.slipBps,
            "initialCash": body.initialCash,
        },
        queued_status=429,
    )


@router.post("/strategies/compare", status_code=201)
async def enqueue_compare(
    body: CompareBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if body.assetType not in ASSET_TYPES:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    if body.strategyIdA == body.strategyIdB:
        raise AppError(
            "Pick two different strategies",
            code="VALIDATION_ERROR",
            status_code=400,
        )
    range_from, range_to = quota.parse_range_dates(body.rangeFrom, body.rangeTo)
    return await _create_lab_report(
        db,
        user_id=user.id,
        kind="compare",
        cost=2,
        request={
            "strategyIdA": body.strategyIdA,
            "strategyIdB": body.strategyIdB,
            "symbol": body.symbol.upper(),
            "assetType": body.assetType,
            "rangeFrom": range_from.isoformat().replace("+00:00", "Z"),
            "rangeTo": range_to.isoformat().replace("+00:00", "Z"),
            "slipBps": body.slipBps,
            "initialCash": body.initialCash,
        },
        queued_status=409,
    )


@router.get("/strategies/{strategy_id}/param-grid")
async def get_param_grid(
    strategy_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    strat = await db.execute(
        select(Strategy).where(
            Strategy.id == strategy_id,
            or_(Strategy.isTemplate.is_(True), Strategy.userId == user.id),
        )
    )
    strategy = strat.scalar_one_or_none()
    if strategy is None:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    try:
        rules = strategy.rules if isinstance(strategy.rules, dict) else {}
        return {"params": list_tunable_params(rules)}
    except Exception:  # noqa: BLE001
        return {"params": []}


@router.post("/strategies/{strategy_id}/param-grid", status_code=201)
async def enqueue_param_grid(
    strategy_id: str,
    body: ParamGridBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    if body.assetType not in ASSET_TYPES:
        raise AppError("Invalid input", code="VALIDATION_ERROR", status_code=400)
    try:
        values = parse_param_values(body.values, 5)
    except ValueError as exc:
        raise AppError(str(exc), code="VALIDATION_ERROR", status_code=400) from exc
    range_from, range_to = quota.parse_range_dates(body.rangeFrom, body.rangeTo)
    return await _create_lab_report(
        db,
        user_id=user.id,
        kind="param_grid",
        cost=len(values),
        request={
            "strategyId": strategy_id,
            "paramId": body.paramId,
            "values": values,
            "symbol": body.symbol.upper(),
            "assetType": body.assetType,
            "rangeFrom": range_from.isoformat().replace("+00:00", "Z"),
            "rangeTo": range_to.isoformat().replace("+00:00", "Z"),
            "slipBps": body.slipBps,
            "initialCash": body.initialCash,
        },
        queued_status=429,
    )


@router.get("/strategies/lab-reports/{report_id}")
async def get_lab_report(
    report_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    report = await db.get(StrategyLabReport, report_id)
    if not report or report.userId != user.id:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    return {"report": serialize_lab_report(report)}


@router.post("/strategies/lab-reports/{report_id}")
async def share_lab_report(
    report_id: str,
    body: ShareBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    report = await db.get(StrategyLabReport, report_id)
    if not report or report.userId != user.id:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    if report.status != "done":
        raise AppError(
            "Only completed reports can be shared",
            code="VALIDATION_ERROR",
            status_code=400,
        )
    if body.revoke:
        report.shareToken = None
    else:
        report.shareToken = report.shareToken or create_share_token()
    await db.commit()
    await db.refresh(report)
    return {"report": serialize_lab_report(report)}


@router.get("/strategies/share/{token}")
async def public_share(
    token: str,
    db: AsyncSession = Depends(get_db),
) -> dict:
    if not token or len(token) < 16 or len(token) > 64:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    res = await db.execute(
        select(StrategyReplay, Strategy.name)
        .join(Strategy, Strategy.id == StrategyReplay.strategyId)
        .where(StrategyReplay.shareToken == token, StrategyReplay.status == "done")
    )
    row = res.first()
    if row:
        replay, name = row
        pub = serialize_replay(replay)
        pub.pop("userId", None)
        pub.pop("shareToken", None)
        return {"kind": "replay", "strategyName": name, "replay": pub}
    report = await db.scalar(
        select(StrategyLabReport).where(
            StrategyLabReport.shareToken == token,
            StrategyLabReport.status == "done",
        )
    )
    if report:
        return {"kind": "lab", "report": serialize_lab_report(report, public=True)}
    raise AppError("Not found", code="NOT_FOUND", status_code=404)


@router.post("/strategies/replays/{replay_id}/share")
async def share_replay(
    replay_id: str,
    body: ShareBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    replay = await db.get(StrategyReplay, replay_id)
    if not replay or replay.userId != user.id:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    if replay.status != "done":
        raise AppError(
            "Only completed replays can be shared",
            code="VALIDATION_ERROR",
            status_code=400,
        )
    if body.revoke:
        replay.shareToken = None
    else:
        replay.shareToken = replay.shareToken or create_share_token()
    await db.commit()
    await db.refresh(replay)
    return {"replay": serialize_replay(replay)}


@router.post("/strategies/replays/{replay_id}/ai-review")
async def replay_ai_review(
    replay_id: str,
    request: Request,
    body: AiReviewBody | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    _ = request
    body = body or AiReviewBody()
    config = await ai_cfg.resolve_ai_config(db, user.id)
    if not config:
        raise AppError(
            "AI is not configured",
            code="AI_NOT_CONFIGURED",
            status_code=503,
            details={"disclaimer": review_svc.ai_disclaimer(body.locale or "en")},
        )
    if config["source"] != "user":
        await ai_quota.consume_ai_quota(db, user, 1)

    replay = await db.get(StrategyReplay, replay_id)
    if not replay or replay.userId != user.id:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    if replay.status != "done" or not replay.result:
        raise AppError(
            "Replay must be completed first",
            code="VALIDATION_ERROR",
            status_code=400,
        )
    strategy = await db.get(Strategy, replay.strategyId)
    result = replay.result if isinstance(replay.result, dict) else {}
    trades = result.get("trades") if isinstance(result.get("trades"), list) else []
    return await review_svc.build_replay_process_review(
        db,
        user_id=user.id,
        locale=body.locale,
        payload={
            "symbol": replay.symbol,
            "assetType": replay.assetType,
            "strategyName": strategy.name if strategy else "",
            "rangeFrom": replay.rangeFrom.isoformat(),
            "rangeTo": replay.rangeTo.isoformat(),
            "metrics": {
                "totalReturnPct": result.get("totalReturnPct"),
                "maxDrawdownPct": result.get("maxDrawdownPct"),
                "buyHoldReturnPct": result.get("buyHoldReturnPct"),
                "winRate": result.get("winRate"),
                "tradeCount": result.get("tradeCount"),
            },
            "assumptions": result.get("assumptions"),
            "tradeSample": trades[:12],
        },
    )
