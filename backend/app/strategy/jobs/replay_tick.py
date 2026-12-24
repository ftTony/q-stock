"""Drain StrategyReplay pending jobs (Python Worker)."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select, update

from app.core.db import SessionLocal
from app.models.strategy import Strategy, StrategyReplay
from app.services.market_creds import load_user_market_creds
from app.strategy.bars import REPLAY_MAX_BARS, load_replay_bars
from app.strategy.engine.replay import run_replay
from app.strategy.engine.walk_forward import walk_forward
from app.strategy.evidence import attach_evidence, build_replay_evidence

log = logging.getLogger(__name__)

STALE_RUNNING_MS = 10 * 60 * 1000


async def claim_strategy_replay(db, replay_id: str) -> bool:
    res = await db.execute(
        update(StrategyReplay)
        .where(StrategyReplay.id == replay_id, StrategyReplay.status == "pending")
        .values(status="running", error=None, updatedAt=datetime.now(timezone.utc))
    )
    await db.commit()
    return res.rowcount == 1  # type: ignore[attr-defined]


async def _requeue_stale(db) -> None:
    cutoff = datetime.now(timezone.utc) - timedelta(milliseconds=STALE_RUNNING_MS)
    res = await db.execute(
        update(StrategyReplay)
        .where(StrategyReplay.status == "running", StrategyReplay.updatedAt < cutoff)
        .values(
            status="pending",
            error="Requeued after stale running lock",
            updatedAt=datetime.now(timezone.utc),
        )
    )
    if res.rowcount:  # type: ignore[attr-defined]
        log.warning("[strategy-replay] requeued %s stale job(s)", res.rowcount)
        await db.commit()


def _clamp_assumptions(raw: dict[str, Any] | None) -> tuple[int, float, bool]:
    a = raw or {}
    slip = min(50, max(0, int(a.get("slipBps") or 5)))
    cash = min(1_000_000, max(1000, float(a.get("initialCash") or 100_000)))
    want_wf = bool(a.get("walkForward"))
    return slip, cash, want_wf


async def run_strategy_replay_job(replay_id: str) -> None:
    async with SessionLocal() as db:
        job = await db.get(StrategyReplay, replay_id)
        if not job:
            return
        if job.status == "pending":
            claimed = await claim_strategy_replay(db, replay_id)
            if not claimed:
                return
            job = await db.get(StrategyReplay, replay_id)
            if not job:
                return
        elif job.status != "running":
            return

        strategy = await db.get(Strategy, job.strategyId)
        if not strategy:
            job.status = "failed"
            job.error = "Strategy not found"
            await db.commit()
            return

        try:
            slip_bps, initial_cash, want_wf = _clamp_assumptions(job.assumptions)
            store = None
            try:
                store = await load_user_market_creds(db, job.userId)
            except Exception:  # noqa: BLE001
                store = None

            bars = await load_replay_bars(
                symbol=job.symbol,
                asset_type=job.assetType,
                range_from=job.rangeFrom,
                range_to=job.rangeTo,
                store=store,
            )
            assumptions = {
                "fill": "signal_close",
                "slipBps": slip_bps,
                "initialCash": initial_cash,
            }
            result = run_replay(bars, strategy.rules, assumptions)
            evidence = build_replay_evidence(
                symbol=job.symbol,
                asset_type=job.assetType,
                range_from=job.rangeFrom,
                range_to=job.rangeTo,
                slip_bps=slip_bps,
                initial_cash=initial_cash,
                bar_count=len(bars),
                max_bars=REPLAY_MAX_BARS,
            )
            payload = attach_evidence(result, evidence)
            if want_wf or (job.assumptions or {}).get("includeWalkForward"):
                folds = int((job.assumptions or {}).get("walkForwardFolds") or 3)
                payload["walkForward"] = walk_forward(
                    bars, strategy.rules, assumptions, folds=folds
                )
            job.status = "done"
            job.result = payload
            job.error = None
            job.updatedAt = datetime.now(timezone.utc)
            await db.commit()
        except Exception as exc:  # noqa: BLE001
            job.status = "failed"
            job.error = str(exc)[:500]
            job.updatedAt = datetime.now(timezone.utc)
            await db.commit()
            log.warning("[strategy-replay] job %s failed: %s", replay_id, exc)


async def tick_strategy_replays(limit: int = 2) -> int:
    async with SessionLocal() as db:
        await _requeue_stale(db)
        res = await db.execute(
            select(StrategyReplay.id)
            .where(StrategyReplay.status == "pending")
            .order_by(StrategyReplay.createdAt.asc())
            .limit(max(1, min(10, limit)))
        )
        ids = [row[0] for row in res.all()]

    done = 0
    for rid in ids:
        claimed = False
        async with SessionLocal() as db:
            claimed = await claim_strategy_replay(db, rid)
        if not claimed:
            continue
        await run_strategy_replay_job(rid)
        done += 1
    if done:
        log.info("[strategy-replay] drained=%s", done)
    return done
