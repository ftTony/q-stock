"""Paper equity calendar snapshots — parity with equity-snapshot / calendar-math."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.ids import new_id
from app.models.paper import PaperEquitySnapshot, PaperPosition
from app.services import paper_fx as fx
from app.services import paper_wallets as wallets
from app.services import trading as trading_svc


def utc_day_string(d: datetime | None = None) -> str:
    return fx.utc_day_string(d)


def prev_utc_day(yyyy_mm_dd: str) -> str:
    t = date.fromisoformat(yyyy_mm_dd)
    return (t - timedelta(days=1)).isoformat()


def day_pnl(
    snapshots: list[dict],
) -> dict[str, float | None]:
    sorted_rows = sorted(snapshots, key=lambda s: s["asOfDate"])
    by_day = {s["asOfDate"]: float(s["equity"]) for s in sorted_rows}
    out: dict[str, float | None] = {}
    for s in sorted_rows:
        prev = prev_utc_day(s["asOfDate"])
        prev_eq = by_day.get(prev)
        out[s["asOfDate"]] = None if prev_eq is None else float(s["equity"]) - prev_eq
    return out


def needs_today_backfill(existing_as_of: str | None, today_utc: str) -> bool:
    return existing_as_of != today_utc


async def compute_cash_book_snapshot(db: AsyncSession, user_id: str) -> dict[str, float]:
    account = await trading_svc.ensure_account(db, user_id, "cash")
    await wallets.ensure_wallets_for_account(db, account.id)
    # One-time sync if USD wallet empty but legacy cash remains.
    usd = await wallets.get_wallet_balance(db, account.id, "USD")
    if usd == 0 and Decimal(account.cashBalance) > 0:
        await wallets.set_wallet_balance(db, account.id, "USD", account.cashBalance)
        await db.flush()

    wallet_rows = await wallets.list_wallet_balances(db, account.id)
    rates = await fx.load_usd_cross_rates(db)
    cash_usd = fx.sum_wallets_in_reporting_usd(wallet_rows, rates)

    pos_res = await db.execute(
        select(PaperPosition).where(
            PaperPosition.userId == user_id,
            PaperPosition.accountType == "cash",
        )
    )
    positions = list(pos_res.scalars())
    positions_value_usd = 0.0
    quote_map: dict[str, float] = {}
    if positions:
        try:
            from app.services.market.facade import get_quotes

            qlist = await get_quotes(
                [{"symbol": p.symbol, "assetType": p.assetType} for p in positions]
            )
            for q in qlist:
                price = float(q.get("price") or 0)
                if price > 0:
                    quote_map[f"{q['assetType']}:{q['symbol']}"] = price
        except Exception:  # noqa: BLE001
            quote_map = {}

    for p in positions:
        qty = float(p.qty)
        cost = float(p.avgCost)
        price = quote_map.get(f"{p.assetType}:{p.symbol}", cost)
        positions_value_usd += fx.position_notional_reporting_usd(
            p.assetType, qty, price, rates
        )

    interest, _ = trading_svc.accrue_interest(
        account.accountType,
        Decimal(account.borrowedBalance or 0),
        Decimal(account.interestAccrued or 0),
        account.interestAccruedAt,
    )
    borrowed_usd = float(account.borrowedBalance or 0)
    equity = cash_usd + positions_value_usd - borrowed_usd - float(interest)
    return {
        "equity": equity,
        "cashUsd": cash_usd,
        "positionsValueUsd": positions_value_usd,
        "borrowedUsd": borrowed_usd,
    }


async def upsert_cash_snapshot(
    db: AsyncSession,
    user_id: str,
    as_of_date: str,
    source: str,
) -> None:
    snap = await compute_cash_book_snapshot(db, user_id)
    as_of = date.fromisoformat(as_of_date)
    res = await db.execute(
        select(PaperEquitySnapshot).where(
            PaperEquitySnapshot.userId == user_id,
            PaperEquitySnapshot.accountType == "cash",
            PaperEquitySnapshot.asOfDate == as_of,
        )
    )
    row = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if row is None:
        db.add(
            PaperEquitySnapshot(
                id=new_id(),
                userId=user_id,
                accountType="cash",
                asOfDate=as_of,
                equity=Decimal(str(snap["equity"])),
                cashUsd=Decimal(str(snap["cashUsd"])),
                positionsValueUsd=Decimal(str(snap["positionsValueUsd"])),
                borrowedUsd=Decimal(str(snap["borrowedUsd"])),
                source=source,
                createdAt=now,
                updatedAt=now,
            )
        )
    else:
        row.equity = Decimal(str(snap["equity"]))
        row.cashUsd = Decimal(str(snap["cashUsd"]))
        row.positionsValueUsd = Decimal(str(snap["positionsValueUsd"]))
        row.borrowedUsd = Decimal(str(snap["borrowedUsd"]))
        row.source = source
        row.updatedAt = now
    await db.commit()


async def ensure_today_cash_snapshot(
    db: AsyncSession, user_id: str, now: datetime | None = None
) -> None:
    today = utc_day_string(now)
    as_of = date.fromisoformat(today)
    res = await db.execute(
        select(PaperEquitySnapshot.asOfDate).where(
            PaperEquitySnapshot.userId == user_id,
            PaperEquitySnapshot.accountType == "cash",
            PaperEquitySnapshot.asOfDate == as_of,
        )
    )
    existing = res.scalar_one_or_none()
    existing_s = existing.isoformat() if existing is not None else None
    if not needs_today_backfill(existing_s, today):
        return
    await upsert_cash_snapshot(db, user_id, today, "page_backfill")


async def list_cash_snapshots(
    db: AsyncSession, user_id: str, from_day: str, to_day: str
) -> list[dict]:
    res = await db.execute(
        select(PaperEquitySnapshot)
        .where(
            PaperEquitySnapshot.userId == user_id,
            PaperEquitySnapshot.accountType == "cash",
            PaperEquitySnapshot.asOfDate >= date.fromisoformat(from_day),
            PaperEquitySnapshot.asOfDate <= date.fromisoformat(to_day),
        )
        .order_by(PaperEquitySnapshot.asOfDate.asc())
    )
    return [
        {
            "asOfDate": r.asOfDate.isoformat(),
            "equity": float(r.equity),
            "cashUsd": float(r.cashUsd),
            "positionsValueUsd": float(r.positionsValueUsd),
            "borrowedUsd": float(r.borrowedUsd),
            "source": r.source,
        }
        for r in res.scalars()
    ]
