"""Drain StrategyLabReport pending jobs."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import or_, select, update

from app.core.db import SessionLocal
from app.models.strategy import Strategy, StrategyLabReport
from app.services.market_creds import load_user_market_creds
from app.strategy.bars import load_replay_bars
from app.strategy.engine.replay import run_replay
from app.strategy.evidence import build_replay_evidence
from app.strategy.lab_metrics import apply_param_value, pick_metrics, slim_equity

log = logging.getLogger(__name__)
STALE_MS = 15 * 60 * 1000


def _assumptions(req: dict[str, Any]) -> dict[str, Any]:
    return {
        "fill": "signal_close",
        "slipBps": min(50, max(0, int(req.get("slipBps") or 5))),
        "initialCash": min(
            1_000_000, max(1000, float(req.get("initialCash") or 100_000))
        ),
    }


async def _load_strategy(db, strategy_id: str, user_id: str) -> Strategy | None:
    res = await db.execute(
        select(Strategy).where(
            Strategy.id == strategy_id,
            or_(Strategy.isTemplate.is_(True), Strategy.userId == user_id),
        )
    )
    return res.scalar_one_or_none()


async def claim_lab(db, report_id: str) -> bool:
    res = await db.execute(
        update(StrategyLabReport)
        .where(StrategyLabReport.id == report_id, StrategyLabReport.status == "pending")
        .values(status="running", error=None, updatedAt=datetime.now(timezone.utc))
    )
    await db.commit()
    return res.rowcount == 1  # type: ignore[attr-defined]


async def run_lab_report_job(report_id: str) -> None:
    async with SessionLocal() as db:
        job = await db.get(StrategyLabReport, report_id)
        if not job:
            return
        if job.status == "pending":
            if not await claim_lab(db, report_id):
                return
            job = await db.get(StrategyLabReport, report_id)
            if not job:
                return
        elif job.status != "running":
            return

        req = job.request or {}
        try:
            store = None
            try:
                store = await load_user_market_creds(db, job.userId)
            except Exception:  # noqa: BLE001
                store = None
            assumptions = _assumptions(req)
            range_from = datetime.fromisoformat(
                str(req["rangeFrom"]).replace("Z", "+00:00")
            )
            range_to = datetime.fromisoformat(
                str(req["rangeTo"]).replace("Z", "+00:00")
            )

            if job.kind == "basket":
                strategy = await _load_strategy(db, str(req.get("strategyId")), job.userId)
                if not strategy:
                    raise ValueError("Strategy not found")
                symbols = [
                    str(s).upper().strip()
                    for s in (req.get("symbols") or [])
                    if str(s).strip()
                ][:10]
                if len(symbols) < 2:
                    raise ValueError("Need 2–10 symbols")
                rows = []
                for symbol in symbols:
                    try:
                        bars = await load_replay_bars(
                            symbol=symbol,
                            asset_type=req["assetType"],
                            range_from=range_from,
                            range_to=range_to,
                            store=store,
                        )
                        run = run_replay(bars, strategy.rules, assumptions)
                        rows.append(
                            {
                                "symbol": symbol,
                                "ok": True,
                                "metrics": pick_metrics(run),
                                "barCount": len(bars),
                            }
                        )
                    except Exception as exc:  # noqa: BLE001
                        rows.append(
                            {"symbol": symbol, "ok": False, "error": str(exc)[:200]}
                        )
                evidence = build_replay_evidence(
                    symbol=",".join(symbols[:3]),
                    asset_type=req["assetType"],
                    range_from=range_from,
                    range_to=range_to,
                    slip_bps=assumptions["slipBps"],
                    initial_cash=assumptions["initialCash"],
                    bar_count=0,
                    extra={
                        "disclaimer": "Basket replay ran sequentially on daily bars. Not a portfolio optimizer."
                    },
                )
                result = {
                    "strategyId": strategy.id,
                    "strategyName": strategy.name,
                    "assetType": req["assetType"],
                    "assumptions": {
                        **assumptions,
                        "disclaimer": evidence["disclaimer"],
                    },
                    "evidence": evidence,
                    "rows": rows,
                }
            elif job.kind == "compare":
                a = await _load_strategy(db, str(req.get("strategyIdA")), job.userId)
                b = await _load_strategy(db, str(req.get("strategyIdB")), job.userId)
                if not a or not b:
                    raise ValueError("Strategy not found")
                symbol = str(req.get("symbol", "")).upper()
                bars = await load_replay_bars(
                    symbol=symbol,
                    asset_type=req["assetType"],
                    range_from=range_from,
                    range_to=range_to,
                    store=store,
                )
                run_a = run_replay(bars, a.rules, assumptions)
                run_b = run_replay(bars, b.rules, assumptions)
                evidence = build_replay_evidence(
                    symbol=symbol,
                    asset_type=req["assetType"],
                    range_from=range_from,
                    range_to=range_to,
                    slip_bps=assumptions["slipBps"],
                    initial_cash=assumptions["initialCash"],
                    bar_count=len(bars),
                    extra={
                        "disclaimer": "Educational dual-rule compare on daily closes. Not future performance."
                    },
                )
                result = {
                    "symbol": symbol,
                    "assetType": req["assetType"],
                    "barCount": len(bars),
                    "assumptions": {
                        **assumptions,
                        "barCount": len(bars),
                        "disclaimer": evidence["disclaimer"],
                    },
                    "evidence": evidence,
                    "legs": [
                        {
                            "strategyId": a.id,
                            "name": a.name,
                            "metrics": pick_metrics(run_a),
                            "equityCurve": slim_equity(run_a),
                        },
                        {
                            "strategyId": b.id,
                            "name": b.name,
                            "metrics": pick_metrics(run_b),
                            "equityCurve": slim_equity(run_b),
                        },
                    ],
                }
            elif job.kind == "param_grid":
                strategy = await _load_strategy(db, str(req.get("strategyId")), job.userId)
                if not strategy:
                    raise ValueError("Strategy not found")
                symbol = str(req.get("symbol", "")).upper()
                bars = await load_replay_bars(
                    symbol=symbol,
                    asset_type=req["assetType"],
                    range_from=range_from,
                    range_to=range_to,
                    store=store,
                )
                param_id = str(req.get("paramId"))
                values = [float(v) for v in (req.get("values") or [])]
                rows = []
                for value in values:
                    rules = apply_param_value(strategy.rules, param_id, value)
                    run = run_replay(bars, rules, assumptions)
                    rows.append({"value": value, "metrics": pick_metrics(run)})
                evidence = build_replay_evidence(
                    symbol=symbol,
                    asset_type=req["assetType"],
                    range_from=range_from,
                    range_to=range_to,
                    slip_bps=assumptions["slipBps"],
                    initial_cash=assumptions["initialCash"],
                    bar_count=len(bars),
                    extra={
                        "disclaimer": "Tiny param grid on one knob — easy to overfit. Educational only."
                    },
                )
                result = {
                    "symbol": symbol,
                    "assetType": req["assetType"],
                    "strategyId": strategy.id,
                    "strategyName": strategy.name,
                    "paramId": param_id,
                    "barCount": len(bars),
                    "assumptions": {
                        **assumptions,
                        "barCount": len(bars),
                        "disclaimer": evidence["disclaimer"],
                    },
                    "evidence": evidence,
                    "rows": rows,
                }
            else:
                raise ValueError(f"Unknown lab kind: {job.kind}")

            job.status = "done"
            job.result = result
            job.error = None
            job.updatedAt = datetime.now(timezone.utc)
            await db.commit()
        except Exception as exc:  # noqa: BLE001
            job.status = "failed"
            job.error = str(exc)[:500]
            job.updatedAt = datetime.now(timezone.utc)
            await db.commit()
            log.warning("[strategy-lab] job %s failed: %s", report_id, exc)


async def tick_strategy_lab_reports(limit: int = 1) -> int:
    async with SessionLocal() as db:
        cutoff = datetime.now(timezone.utc) - timedelta(milliseconds=STALE_MS)
        await db.execute(
            update(StrategyLabReport)
            .where(
                StrategyLabReport.status == "running",
                StrategyLabReport.updatedAt < cutoff,
            )
            .values(
                status="pending",
                error="Requeued after stale running lock",
                updatedAt=datetime.now(timezone.utc),
            )
        )
        await db.commit()
        res = await db.execute(
            select(StrategyLabReport.id)
            .where(StrategyLabReport.status == "pending")
            .order_by(StrategyLabReport.createdAt.asc())
            .limit(max(1, min(5, limit)))
        )
        ids = [row[0] for row in res.all()]

    done = 0
    for rid in ids:
        async with SessionLocal() as db:
            claimed = await claim_lab(db, rid)
        if not claimed:
            continue
        await run_lab_report_job(rid)
        done += 1
    if done:
        log.info("[strategy-lab] drained=%s", done)
    return done
