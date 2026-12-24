"""Rule-candidate mining API (enqueue + poll)."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.core.errors import AppError
from app.core.ids import new_id
from app.models.strategy import Strategy, StrategyMiningJob
from app.models.user import User
from app.strategy.factors.catalog import list_catalog
from app.strategy.jobs.mining_tick import (
    RULE_MINING_MAX_FACTORS,
    RULE_MINING_MAX_SYMBOLS,
    _draft_rules_from_factor,
)

router = APIRouter(dependencies=[Depends(enforce_rate_limit)])


class MiningCreateBody(BaseModel):
    symbols: list[str] = Field(min_length=1)
    assetType: str = "stock"
    rangeFrom: str
    rangeTo: str
    factorIds: list[str] | None = None
    slipBps: float | None = Field(default=5, ge=0, le=50)
    initialCash: float | None = Field(default=100_000, ge=1000, le=1_000_000)
    corrThreshold: float | None = Field(default=0.7, ge=0.1, le=0.99)
    finalistLimit: int | None = Field(default=5, ge=1, le=10)
    walkForwardFolds: int | None = Field(default=3, ge=1, le=5)


class AdoptBody(BaseModel):
    jobId: str
    factorId: str
    name: str | None = Field(default=None, max_length=80)


def _serialize_job(j: StrategyMiningJob) -> dict:
    return {
        "id": j.id,
        "userId": j.userId,
        "config": j.config,
        "status": j.status,
        "result": j.result,
        "error": j.error,
        "createdAt": j.createdAt,
        "updatedAt": j.updatedAt,
    }


@router.get("/strategies/mining/catalog")
async def mining_catalog(_user: User = Depends(require_user)):
    return {
        "factors": list_catalog(),
        "maxSymbols": RULE_MINING_MAX_SYMBOLS,
        "maxFactors": RULE_MINING_MAX_FACTORS,
    }


@router.get("/strategies/mining/jobs")
async def list_mining_jobs(
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(StrategyMiningJob)
        .where(StrategyMiningJob.userId == user.id)
        .order_by(StrategyMiningJob.createdAt.desc())
        .limit(20)
    )
    return {"jobs": [_serialize_job(j) for j in res.scalars()]}


@router.get("/strategies/mining/jobs/{job_id}")
async def get_mining_job(
    job_id: str,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(StrategyMiningJob, job_id)
    if not job or job.userId != user.id:
        raise AppError("Mining job not found", code="not_found", status_code=404)
    return {"job": _serialize_job(job)}


@router.post("/strategies/mining/jobs")
async def create_mining_job(
    body: MiningCreateBody,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    symbols = [s.upper().strip() for s in body.symbols if s.strip()]
    if len(symbols) > RULE_MINING_MAX_SYMBOLS:
        raise AppError(
            f"Universe exceeds max {RULE_MINING_MAX_SYMBOLS} symbols",
            code="universe_too_large",
            status_code=400,
        )
    if not symbols:
        raise AppError("Select at least one symbol", code="empty_universe", status_code=400)

    if body.factorIds is not None and len(body.factorIds) > RULE_MINING_MAX_FACTORS:
        raise AppError(
            f"Factor selection exceeds max {RULE_MINING_MAX_FACTORS}",
            code="factors_too_many",
            status_code=400,
        )

    pending = await db.execute(
        select(StrategyMiningJob).where(
            StrategyMiningJob.userId == user.id,
            StrategyMiningJob.status.in_(("pending", "running")),
        )
    )
    if pending.scalars().first():
        raise AppError("A mining job is already queued", code="queued", status_code=409)

    try:
        datetime.fromisoformat(body.rangeFrom.replace("Z", "+00:00"))
        datetime.fromisoformat(body.rangeTo.replace("Z", "+00:00"))
    except ValueError as exc:
        raise AppError("Invalid date range", code="bad_range", status_code=400) from exc

    now = datetime.now(timezone.utc)
    job = StrategyMiningJob(
        id=new_id(),
        userId=user.id,
        config={
            "symbols": symbols,
            "assetType": body.assetType,
            "rangeFrom": body.rangeFrom,
            "rangeTo": body.rangeTo,
            "factorIds": body.factorIds,
            "slipBps": body.slipBps,
            "initialCash": body.initialCash,
            "corrThreshold": body.corrThreshold,
            "finalistLimit": body.finalistLimit,
            "walkForwardFolds": body.walkForwardFolds,
        },
        status="pending",
        createdAt=now,
        updatedAt=now,
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    from app.messaging.strategy_jobs import publish_strategy_job

    await publish_strategy_job("mining", job.id)
    return {"job": _serialize_job(job)}


@router.post("/strategies/mining/adopt")
async def adopt_factor_as_strategy(
    body: AdoptBody,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(StrategyMiningJob, body.jobId)
    if not job or job.userId != user.id:
        raise AppError("Mining job not found", code="not_found", status_code=404)
    if job.status != "done" or not job.result:
        raise AppError("Mining result not ready", code="not_ready", status_code=400)

    finalists = job.result.get("finalists") or []
    if body.factorId not in finalists:
        raise AppError(
            "Only finalist factors can be adopted",
            code="not_finalist",
            status_code=400,
        )

    rules = _draft_rules_from_factor(body.factorId)
    # Prefer draft from result if present
    for d in job.result.get("drafts") or []:
        if d.get("factorId") == body.factorId and d.get("rules"):
            rules = d["rules"]
            break

    name = (body.name or f"Rule from {body.factorId}").strip()[:80]
    now = datetime.now(timezone.utc)
    strategy = Strategy(
        id=new_id(),
        userId=user.id,
        name=name,
        description=f"Adopted from rule-candidate mining ({body.factorId}). Confirm and edit before relying on it.",
        rules=rules,
        isTemplate=False,
        createdAt=now,
        updatedAt=now,
    )
    db.add(strategy)
    await db.commit()
    await db.refresh(strategy)
    return {
        "strategy": {
            "id": strategy.id,
            "name": strategy.name,
            "rules": strategy.rules,
        }
    }
