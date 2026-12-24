"""Replay + lab daily quota — parity with frontend/src/lib/strategy/replay-quota.ts."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.strategy import StrategyLabReport, StrategyReplay

REPLAY_DAILY_LIMIT = 20
MAX_RANGE_DAYS = 365 * 5


def _day_start_utc(now: datetime | None = None) -> datetime:
    now = now or datetime.now(timezone.utc)
    return now.astimezone(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)


async def count_replay_quota_used(db: AsyncSession, user_id: str) -> int:
    day_start = _day_start_utc()
    replays = await db.scalar(
        select(func.count())
        .select_from(StrategyReplay)
        .where(StrategyReplay.userId == user_id, StrategyReplay.createdAt >= day_start)
    )
    lab_cost = await db.scalar(
        select(func.coalesce(func.sum(StrategyLabReport.cost), 0)).where(
            StrategyLabReport.userId == user_id,
            StrategyLabReport.createdAt >= day_start,
        )
    )
    return int(replays or 0) + int(lab_cost or 0)


async def assert_replay_quota(
    db: AsyncSession, user_id: str, extra_cost: int
) -> dict[str, int]:
    used = await count_replay_quota_used(db, user_id)
    if used + extra_cost > REPLAY_DAILY_LIMIT:
        raise AppError(
            "Daily replay limit reached",
            code="daily_limit",
            status_code=429,
            details={"used": used, "limit": REPLAY_DAILY_LIMIT},
        )
    return {"used": used, "limit": REPLAY_DAILY_LIMIT}


async def has_active_replay_work(db: AsyncSession, user_id: str) -> bool:
    replay = await db.scalar(
        select(func.count())
        .select_from(StrategyReplay)
        .where(
            StrategyReplay.userId == user_id,
            StrategyReplay.status.in_(["pending", "running"]),
        )
    )
    lab = await db.scalar(
        select(func.count())
        .select_from(StrategyLabReport)
        .where(
            StrategyLabReport.userId == user_id,
            StrategyLabReport.status.in_(["pending", "running"]),
        )
    )
    return int(replay or 0) + int(lab or 0) >= 1


def parse_range_dates(from_s: str, to_s: str) -> tuple[datetime, datetime]:
    try:
        range_from = datetime.fromisoformat(from_s.replace("Z", "+00:00"))
        range_to = datetime.fromisoformat(to_s.replace("Z", "+00:00"))
    except ValueError as exc:
        raise AppError("Invalid date range", code="VALIDATION_ERROR", status_code=400) from exc
    if range_from.tzinfo is None:
        range_from = range_from.replace(tzinfo=timezone.utc)
    if range_to.tzinfo is None:
        range_to = range_to.replace(tzinfo=timezone.utc)
    if range_from >= range_to:
        raise AppError("Invalid date range", code="VALIDATION_ERROR", status_code=400)
    if (range_to - range_from).total_seconds() > MAX_RANGE_DAYS * 86400:
        raise AppError(
            "Range too long (max 5 years)",
            code="RANGE_TOO_LONG",
            status_code=400,
        )
    return range_from, range_to
