"""Drain StrategyMiningJob pending tasks."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select, update

from app.core.db import SessionLocal
from app.models.strategy import StrategyMiningJob
from app.services.market_creds import load_user_market_creds
from app.strategy.bars import load_replay_bars
from app.strategy.engine.walk_forward import walk_forward
from app.strategy.factors.catalog import catalog_by_id, default_selected_ids
from app.strategy.factors.metrics import rank_factors

log = logging.getLogger(__name__)

RULE_MINING_MAX_SYMBOLS = 50
RULE_MINING_MAX_FACTORS = 20
STALE_MS = 20 * 60 * 1000


async def claim_mining(db, job_id: str) -> bool:
    res = await db.execute(
        update(StrategyMiningJob)
        .where(StrategyMiningJob.id == job_id, StrategyMiningJob.status == "pending")
        .values(status="running", error=None, updatedAt=datetime.now(timezone.utc))
    )
    await db.commit()
    return res.rowcount == 1  # type: ignore[attr-defined]


def _draft_rules_from_factor(factor_id: str) -> dict[str, Any]:
    """Map selected factor to a simple long-only rule draft."""
    cat = catalog_by_id().get(factor_id) or {}
    params = cat.get("params") or {}
    sizing = {"mode": "fixedNotional", "notional": 5000}

    if factor_id.startswith("rsi_"):
        period = int(params.get("period") or 14)
        return {
            "version": 1,
            "market": "stock",
            "entry": [
                {
                    "type": "rsi_threshold",
                    "period": period,
                    "level": 30,
                    "op": "cross_up",
                }
            ],
            "exit": [
                {
                    "type": "rsi_threshold",
                    "period": period,
                    "level": 70,
                    "op": "cross_down",
                }
            ],
            "sizing": sizing,
            "constraints": {"cooldownBars": 1},
        }

    if factor_id.startswith("mom_") or factor_id.startswith("qlib_roc"):
        lookback = int(params.get("lookback") or params.get("period") or 20)
        return {
            "version": 1,
            "market": "stock",
            "entry": [
                {
                    "type": "momentum_pct",
                    "lookback": lookback,
                    "pct": 0.01,
                    "op": "gt",
                }
            ],
            "exit": [
                {
                    "type": "momentum_pct",
                    "lookback": lookback,
                    "pct": 0.01,
                    "op": "lt",
                }
            ],
            "sizing": sizing,
            "constraints": {"cooldownBars": 1},
        }

    if factor_id.startswith("pct_from_high_"):
        lookback = int(params.get("period") or 20)
        return {
            "version": 1,
            "market": "stock",
            "entry": [{"type": "break_high", "lookback": lookback}],
            "exit": [
                {
                    "type": "drawdown_from_high",
                    "lookback": lookback,
                    "pct": 8,
                }
            ],
            "sizing": sizing,
            "constraints": {"cooldownBars": 1},
        }

    if factor_id.startswith("ma_dev_"):
        period = int(params.get("period") or 20)
        return {
            "version": 1,
            "market": "stock",
            "entry": [{"type": "price_vs_ma", "period": period, "op": "gt"}],
            "exit": [{"type": "price_vs_ma", "period": period, "op": "lt"}],
            "sizing": sizing,
            "constraints": {"cooldownBars": 1},
        }

    return {
        "version": 1,
        "market": "stock",
        "entry": [{"type": "break_high", "lookback": 20}],
        "exit": [{"type": "stop_pct", "pct": 8}],
        "sizing": sizing,
    }


async def run_mining_job(job_id: str) -> None:
    async with SessionLocal() as db:
        job = await db.get(StrategyMiningJob, job_id)
        if not job:
            return
        if job.status == "pending":
            if not await claim_mining(db, job_id):
                return
            job = await db.get(StrategyMiningJob, job_id)
            if not job:
                return
        elif job.status != "running":
            return

        cfg = job.config or {}
        try:
            symbols = [
                str(s).upper().strip()
                for s in (cfg.get("symbols") or [])
                if str(s).strip()
            ]
            if len(symbols) > RULE_MINING_MAX_SYMBOLS:
                raise ValueError(
                    f"Universe exceeds max {RULE_MINING_MAX_SYMBOLS} symbols"
                )
            if not symbols:
                raise ValueError("Empty universe")

            raw_ids = cfg.get("factorIds")
            if not raw_ids:
                factor_ids = default_selected_ids()
            else:
                factor_ids = [fid for fid in raw_ids if fid in catalog_by_id()]
            if not factor_ids:
                raise ValueError("No valid factors selected")
            if len(factor_ids) > RULE_MINING_MAX_FACTORS:
                raise ValueError(
                    f"Factor selection exceeds max {RULE_MINING_MAX_FACTORS}"
                )

            asset_type = str(cfg.get("assetType") or "stock")
            range_from = datetime.fromisoformat(
                str(cfg["rangeFrom"]).replace("Z", "+00:00")
            )
            range_to = datetime.fromisoformat(
                str(cfg["rangeTo"]).replace("Z", "+00:00")
            )
            store = None
            try:
                store = await load_user_market_creds(db, job.userId)
            except Exception:  # noqa: BLE001
                store = None

            bars_by_symbol: dict[str, list] = {}
            for symbol in symbols:
                try:
                    bars_by_symbol[symbol] = await load_replay_bars(
                        symbol=symbol,
                        asset_type=asset_type,
                        range_from=range_from,
                        range_to=range_to,
                        store=store,
                    )
                except Exception as exc:  # noqa: BLE001
                    log.info("[mining] skip %s: %s", symbol, exc)

            if not bars_by_symbol:
                raise ValueError("No symbols produced enough bars")

            corr_threshold = float(cfg.get("corrThreshold") or 0.7)
            finalist_limit = int(cfg.get("finalistLimit") or 5)
            ranked = rank_factors(
                factor_ids,
                bars_by_symbol,
                corr_threshold=corr_threshold,
                finalist_limit=finalist_limit,
            )

            # Optional OOS on first finalist using first symbol
            walk = None
            if ranked["finalists"] and bars_by_symbol:
                first_sym = next(iter(bars_by_symbol))
                draft = _draft_rules_from_factor(ranked["finalists"][0])
                slip = min(50, max(0, int(cfg.get("slipBps") or 5)))
                cash = min(
                    1_000_000, max(1000, float(cfg.get("initialCash") or 100_000))
                )
                walk = walk_forward(
                    bars_by_symbol[first_sym],
                    draft,
                    {"fill": "signal_close", "slipBps": slip, "initialCash": cash},
                    folds=int(cfg.get("walkForwardFolds") or 3),
                )

            drafts = [
                {
                    "factorId": fid,
                    "rules": _draft_rules_from_factor(fid),
                    "confirmed": False,
                }
                for fid in ranked["finalists"]
            ]

            job.status = "done"
            job.result = {
                **ranked,
                "universeSize": len(symbols),
                "loadedSymbols": list(bars_by_symbol.keys()),
                "walkForward": walk,
                "drafts": drafts,
                "disclaimer": (
                    "Factor strength/stability is educational — not stock tips "
                    "or return promises."
                ),
            }
            job.error = None
            job.updatedAt = datetime.now(timezone.utc)
            await db.commit()
        except Exception as exc:  # noqa: BLE001
            job.status = "failed"
            job.error = str(exc)[:500]
            job.updatedAt = datetime.now(timezone.utc)
            await db.commit()
            log.warning("[mining] job %s failed: %s", job_id, exc)


async def tick_strategy_mining(limit: int = 1) -> int:
    async with SessionLocal() as db:
        cutoff = datetime.now(timezone.utc) - timedelta(milliseconds=STALE_MS)
        await db.execute(
            update(StrategyMiningJob)
            .where(
                StrategyMiningJob.status == "running",
                StrategyMiningJob.updatedAt < cutoff,
            )
            .values(
                status="pending",
                error="Requeued after stale running lock",
                updatedAt=datetime.now(timezone.utc),
            )
        )
        await db.commit()
        res = await db.execute(
            select(StrategyMiningJob.id)
            .where(StrategyMiningJob.status == "pending")
            .order_by(StrategyMiningJob.createdAt.asc())
            .limit(max(1, min(3, limit)))
        )
        ids = [row[0] for row in res.all()]

    done = 0
    for jid in ids:
        async with SessionLocal() as db:
            claimed = await claim_mining(db, jid)
        if not claimed:
            continue
        await run_mining_job(jid)
        done += 1
    if done:
        log.info("[mining] drained=%s", done)
    return done
