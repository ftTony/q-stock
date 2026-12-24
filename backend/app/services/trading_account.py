"""Paper account lifecycle, metrics, interest, and serialization."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.ids import new_id
from app.models.paper import PaperAccount, PaperOrder, PaperPosition, PaperRiskSettings
from app.services import paper_wallets as wallets

INITIAL_CASH = Decimal("100000")
MARGIN_LEVERAGE = 2
MARGIN_INTEREST_APR = Decimal("0.08")
ACCOUNT_TYPES = ("cash", "margin")

_EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)


def _parse_account_type(value: str | None) -> str:
    return "margin" if value == "margin" else "cash"


def _aware(dt: datetime | None) -> datetime:
    if dt is None:
        return _EPOCH
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _dec(n: float | int | Decimal | None) -> Decimal | None:
    if n is None:
        return None
    return Decimal(str(n))


def account_metrics(
    *,
    account_type: str,
    cash: Decimal,
    gross: Decimal,
    borrowed: Decimal,
    interest: Decimal,
) -> dict[str, Decimal]:
    equity = cash + gross - borrowed - interest
    leverage = Decimal(MARGIN_LEVERAGE) if account_type == "margin" else Decimal("1")
    max_exposure = equity * leverage
    buying_power = (
        max(Decimal("0"), max_exposure - gross)
        if account_type == "margin"
        else max(Decimal("0"), cash)
    )
    return {
        "equity": equity,
        "leverage": leverage,
        "maxExposure": max_exposure,
        "buyingPower": buying_power,
    }


def accrue_interest(
    account_type: str,
    borrowed: Decimal,
    interest_accrued: Decimal,
    interest_accrued_at: datetime | None,
) -> tuple[Decimal, datetime | None]:
    if account_type != "margin" or borrowed <= 0:
        return interest_accrued, interest_accrued_at
    now = datetime.now(timezone.utc)
    base = _aware(interest_accrued_at)
    days = max(0.0, (now - base).total_seconds() / 86_400)
    if days <= 0:
        return interest_accrued, interest_accrued_at
    accrued = (
        interest_accrued
        + borrowed * MARGIN_INTEREST_APR * Decimal(str(days)) / Decimal("365")
    )
    return accrued, now


async def refresh_account_interest(
    db: AsyncSession, account: PaperAccount
) -> PaperAccount:
    accrued, at = accrue_interest(
        account.accountType,
        Decimal(account.borrowedBalance or 0),
        Decimal(account.interestAccrued or 0),
        account.interestAccruedAt,
    )
    if (
        accrued == Decimal(account.interestAccrued or 0)
        and at == account.interestAccruedAt
    ):
        return account
    account.interestAccrued = accrued
    account.interestAccruedAt = at
    await db.commit()
    await db.refresh(account)
    return account


def serialize_account(account: PaperAccount) -> dict:
    return {
        "id": account.id,
        "userId": account.userId,
        "accountType": account.accountType,
        "cashBalance": float(account.cashBalance),
        "currency": account.currency,
        "reportingCurrency": "USD",
        "borrowedBalance": float(account.borrowedBalance or 0),
        "interestAccrued": float(account.interestAccrued or 0),
        "interestAccruedAt": account.interestAccruedAt.isoformat()
        if account.interestAccruedAt
        else None,
        "createdAt": account.createdAt,
        "updatedAt": account.updatedAt,
    }


async def serialize_account_full(db: AsyncSession, account: PaperAccount) -> dict:
    await wallets.ensure_wallets_for_account(db, account.id)
    wallet_rows = await wallets.list_wallet_balances(db, account.id)
    usd = next(
        (float(w["balance"]) for w in wallet_rows if w["currency"] == "USD"),
        float(account.cashBalance),
    )
    base = serialize_account(account)
    base["cashBalance"] = usd
    base["wallets"] = wallet_rows
    return base


def serialize_order(order: PaperOrder, strategy_name: str | None = None) -> dict:
    return {
        "id": order.id,
        "userId": order.userId,
        "accountType": order.accountType,
        "symbol": order.symbol,
        "assetType": order.assetType,
        "side": order.side,
        "type": order.type,
        "qty": float(order.qty),
        "limitPrice": float(order.limitPrice) if order.limitPrice is not None else None,
        "stopPrice": float(order.stopPrice) if order.stopPrice is not None else None,
        "status": order.status,
        "filledPrice": float(order.filledPrice) if order.filledPrice is not None else None,
        "filledAt": order.filledAt.isoformat() if order.filledAt else None,
        "rejectReason": order.rejectReason,
        "emotionTags": order.emotionTags or [],
        "invalidationNote": order.invalidationNote,
        "strategyId": order.strategyId,
        "riskSnapshot": order.riskSnapshot,
        "strategyName": strategy_name,
        "createdAt": order.createdAt,
        "updatedAt": order.updatedAt,
    }


def serialize_position(pos: PaperPosition) -> dict:
    return {
        "id": pos.id,
        "userId": pos.userId,
        "accountType": pos.accountType,
        "symbol": pos.symbol,
        "assetType": pos.assetType,
        "qty": float(pos.qty),
        "avgCost": float(pos.avgCost),
        "createdAt": pos.createdAt,
        "updatedAt": pos.updatedAt,
    }


async def ensure_account(
    db: AsyncSession, user_id: str, account_type: str = "cash"
) -> PaperAccount:
    res = await db.execute(
        select(PaperAccount).where(
            PaperAccount.userId == user_id,
            PaperAccount.accountType == account_type,
        )
    )
    account = res.scalar_one_or_none()
    created = False
    if account is None:
        now = datetime.now(timezone.utc)
        account = PaperAccount(
            id=new_id(),
            userId=user_id,
            accountType=account_type,
            cashBalance=INITIAL_CASH,
            currency="USD",
            borrowedBalance=Decimal("0"),
            interestAccrued=Decimal("0"),
            interestAccruedAt=now if account_type == "margin" else None,
            createdAt=now,
            updatedAt=now,
        )
        db.add(account)
        await db.flush()
        created = True
    await wallets.ensure_wallets_for_account(
        db, account.id, INITIAL_CASH if created else 0
    )
    usd = await wallets.get_wallet_balance(db, account.id, "USD")
    if usd == 0 and Decimal(account.cashBalance) > 0:
        await wallets.set_wallet_balance(db, account.id, "USD", account.cashBalance)
    await db.commit()
    await db.refresh(account)
    return account


async def ensure_accounts(
    db: AsyncSession, user_id: str
) -> tuple[PaperAccount, PaperAccount]:
    cash = await ensure_account(db, user_id, "cash")
    margin = await ensure_account(db, user_id, "margin")
    return cash, margin


async def reset_account(
    db: AsyncSession, user_id: str, account_type: str = "cash"
) -> PaperAccount:
    await ensure_account(db, user_id, account_type)
    orders = await db.execute(
        select(PaperOrder).where(
            PaperOrder.userId == user_id,
            PaperOrder.accountType == account_type,
        )
    )
    for o in orders.scalars():
        await db.delete(o)
    positions = await db.execute(
        select(PaperPosition).where(
            PaperPosition.userId == user_id,
            PaperPosition.accountType == account_type,
        )
    )
    for p in positions.scalars():
        await db.delete(p)
    account = await ensure_account(db, user_id, account_type)
    now = datetime.now(timezone.utc)
    account.cashBalance = INITIAL_CASH
    account.borrowedBalance = Decimal("0")
    account.interestAccrued = Decimal("0")
    account.interestAccruedAt = now if account_type == "margin" else None
    account.dayStartEquity = None
    account.dayStartDate = None
    await wallets.reset_wallets(db, account.id, INITIAL_CASH)
    await db.commit()
    await db.refresh(account)
    return account


async def get_or_create_risk(db: AsyncSession, user_id: str) -> PaperRiskSettings:
    settings = await db.get(PaperRiskSettings, user_id)
    if settings:
        return settings
    settings = PaperRiskSettings(userId=user_id)
    db.add(settings)
    await db.commit()
    await db.refresh(settings)
    return settings
