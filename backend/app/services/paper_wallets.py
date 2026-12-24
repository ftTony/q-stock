"""Multi-currency paper wallets — parity with frontend/src/lib/trading/wallets.ts."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.ids import new_id
from app.models.paper import PaperCashWallet

PAPER_CURRENCIES = ("USD", "HKD", "CNY", "USDT")


def seed_wallet_balances(initial_usd: Decimal | float | int) -> list[dict]:
    usd = Decimal(str(initial_usd))
    return [
        {"currency": ccy, "balance": usd if ccy == "USD" else Decimal("0")}
        for ccy in PAPER_CURRENCIES
    ]


async def ensure_wallets_for_account(
    db: AsyncSession,
    account_id: str,
    initial_usd: Decimal | float | int = 0,
) -> None:
    seeds = seed_wallet_balances(initial_usd)
    now = datetime.now(timezone.utc)
    for row in seeds:
        res = await db.execute(
            select(PaperCashWallet).where(
                PaperCashWallet.accountId == account_id,
                PaperCashWallet.currency == row["currency"],
            )
        )
        if res.scalar_one_or_none() is None:
            db.add(
                PaperCashWallet(
                    id=new_id(),
                    accountId=account_id,
                    currency=row["currency"],
                    balance=row["balance"],
                    createdAt=now,
                    updatedAt=now,
                )
            )
    await db.flush()


async def get_wallet_balance(
    db: AsyncSession, account_id: str, currency: str
) -> Decimal:
    res = await db.execute(
        select(PaperCashWallet).where(
            PaperCashWallet.accountId == account_id,
            PaperCashWallet.currency == currency,
        )
    )
    row = res.scalar_one_or_none()
    return Decimal(row.balance) if row else Decimal("0")


async def list_wallet_balances(
    db: AsyncSession, account_id: str
) -> list[dict[str, float | str]]:
    res = await db.execute(
        select(PaperCashWallet).where(PaperCashWallet.accountId == account_id)
    )
    by_cur = {r.currency: float(r.balance) for r in res.scalars()}
    return [
        {"currency": ccy, "balance": by_cur.get(ccy, 0.0)} for ccy in PAPER_CURRENCIES
    ]


async def adjust_wallet(
    db: AsyncSession,
    account_id: str,
    currency: str,
    delta: Decimal | float,
) -> Decimal:
    delta_d = Decimal(str(delta))
    res = await db.execute(
        select(PaperCashWallet).where(
            PaperCashWallet.accountId == account_id,
            PaperCashWallet.currency == currency,
        )
    )
    row = res.scalar_one_or_none()
    current = Decimal(row.balance) if row else Decimal("0")
    next_bal = current + delta_d
    if next_bal < Decimal("-1e-8"):
        raise AppError(
            "Insufficient wallet balance",
            code="INSUFFICIENT_CURRENCY",
            status_code=400,
        )
    next_bal = max(Decimal("0"), next_bal) if abs(next_bal) < Decimal("1e-8") else next_bal
    now = datetime.now(timezone.utc)
    if row is None:
        db.add(
            PaperCashWallet(
                id=new_id(),
                accountId=account_id,
                currency=currency,
                balance=next_bal,
                createdAt=now,
                updatedAt=now,
            )
        )
    else:
        row.balance = next_bal
        row.updatedAt = now
    await db.flush()
    return next_bal


async def set_wallet_balance(
    db: AsyncSession,
    account_id: str,
    currency: str,
    balance: Decimal | float,
) -> None:
    bal = Decimal(str(balance))
    res = await db.execute(
        select(PaperCashWallet).where(
            PaperCashWallet.accountId == account_id,
            PaperCashWallet.currency == currency,
        )
    )
    row = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if row is None:
        db.add(
            PaperCashWallet(
                id=new_id(),
                accountId=account_id,
                currency=currency,
                balance=bal,
                createdAt=now,
                updatedAt=now,
            )
        )
    else:
        row.balance = bal
        row.updatedAt = now
    await db.flush()


async def reset_wallets(
    db: AsyncSession,
    account_id: str,
    initial_usd: Decimal | float | int,
) -> None:
    await ensure_wallets_for_account(db, account_id, 0)
    for row in seed_wallet_balances(initial_usd):
        await set_wallet_balance(db, account_id, row["currency"], row["balance"])


async def sync_usd_wallet_from_cash(
    db: AsyncSession, account_id: str, cash_balance: Decimal | float
) -> None:
    """Keep USD wallet aligned with legacy cashBalance (USD-centric fills)."""
    await ensure_wallets_for_account(db, account_id, 0)
    await set_wallet_balance(db, account_id, "USD", cash_balance)
