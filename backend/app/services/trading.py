"""Paper order place / fill / amend — account helpers live in trading_account."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.ids import new_id
from app.models.paper import PaperOrder, PaperPosition
from app.services import paper_wallets as wallets
from app.services.market.facade import get_quote
from app.services.market.symbols import normalize_symbol
from app.services.trade_notify import record_trade_notify
from app.services.trading_account import (
    ACCOUNT_TYPES,
    INITIAL_CASH,
    MARGIN_INTEREST_APR,
    MARGIN_LEVERAGE,
    _dec,
    _parse_account_type,
    account_metrics,
    accrue_interest,
    ensure_account,
    ensure_accounts,
    get_or_create_risk,
    refresh_account_interest,
    reset_account,
    serialize_account,
    serialize_account_full,
    serialize_order,
    serialize_position,
)

__all__ = [
    "ACCOUNT_TYPES",
    "INITIAL_CASH",
    "MARGIN_INTEREST_APR",
    "MARGIN_LEVERAGE",
    "_parse_account_type",
    "account_metrics",
    "accrue_interest",
    "cancel_order",
    "ensure_account",
    "ensure_accounts",
    "fill_pending_order",
    "get_or_create_risk",
    "modify_order",
    "place_order",
    "refresh_account_interest",
    "reset_account",
    "serialize_account",
    "serialize_account_full",
    "serialize_order",
    "serialize_position",
    "should_trigger_pending",
]


async def _apply_fill(
    db: AsyncSession,
    *,
    user_id: str,
    account_type: str,
    symbol: str,
    asset_type: str,
    side: str,
    qty: Decimal,
    fill_price: Decimal,
    order: PaperOrder,
) -> PaperOrder:
    account = await ensure_account(db, user_id, account_type)
    interest, interest_at = accrue_interest(
        account.accountType,
        Decimal(account.borrowedBalance or 0),
        Decimal(account.interestAccrued or 0),
        account.interestAccruedAt,
    )
    notional = qty * fill_price
    cash = Decimal(account.cashBalance)
    borrowed = Decimal(account.borrowedBalance or 0)

    if side == "buy":
        if account_type == "cash" and cash + Decimal("1e-8") < notional:
            raise AppError("Insufficient cash", code="INSUFFICIENT_CASH", status_code=400)
        cash_use = min(cash, notional)
        borrow_delta = max(Decimal("0"), notional - cash_use)
        account.cashBalance = cash - cash_use
        account.borrowedBalance = borrowed + borrow_delta
        account.interestAccrued = interest
        account.interestAccruedAt = interest_at

        res = await db.execute(
            select(PaperPosition).where(
                PaperPosition.userId == user_id,
                PaperPosition.accountType == account_type,
                PaperPosition.symbol == symbol,
                PaperPosition.assetType == asset_type,
            )
        )
        pos = res.scalar_one_or_none()
        if pos:
            total_qty = Decimal(pos.qty) + qty
            pos.avgCost = ((Decimal(pos.avgCost) * Decimal(pos.qty)) + notional) / total_qty
            pos.qty = total_qty
        else:
            now = datetime.now(timezone.utc)
            db.add(
                PaperPosition(
                    id=new_id(),
                    userId=user_id,
                    accountType=account_type,
                    symbol=symbol,
                    assetType=asset_type,
                    qty=qty,
                    avgCost=fill_price,
                    createdAt=now,
                    updatedAt=now,
                )
            )
    else:
        res = await db.execute(
            select(PaperPosition).where(
                PaperPosition.userId == user_id,
                PaperPosition.accountType == account_type,
                PaperPosition.symbol == symbol,
                PaperPosition.assetType == asset_type,
            )
        )
        pos = res.scalar_one_or_none()
        held = Decimal(pos.qty) if pos else Decimal("0")
        if float(held) + 1e-8 < float(qty):
            raise AppError(
                "Insufficient position",
                code="INSUFFICIENT_POSITION",
                status_code=400,
            )
        repay = min(borrowed, notional)
        account.borrowedBalance = borrowed - repay
        account.cashBalance = cash + (notional - repay)
        account.interestAccrued = interest
        account.interestAccruedAt = interest_at
        remaining = held - qty
        if remaining <= Decimal("0"):
            await db.delete(pos)
        else:
            pos.qty = remaining

    order.status = "filled"
    order.filledPrice = fill_price
    order.filledAt = datetime.now(timezone.utc)
    await wallets.sync_usd_wallet_from_cash(db, account.id, account.cashBalance)
    await record_trade_notify(
        db,
        user_id=user_id,
        order_id=order.id,
        kind="filled",
        symbol=symbol,
        asset_type=asset_type,
        side=side,
        qty=qty,
        price=fill_price,
    )
    await db.commit()
    await db.refresh(order)
    return order


async def _buying_power(
    db: AsyncSession, user_id: str, account_type: str
) -> dict[str, Decimal]:
    account = await ensure_account(db, user_id, account_type)
    res = await db.execute(
        select(PaperPosition).where(
            PaperPosition.userId == user_id,
            PaperPosition.accountType == account_type,
        )
    )
    gross = sum(
        (Decimal(p.qty) * Decimal(p.avgCost) for p in res.scalars()),
        Decimal("0"),
    )
    interest, _ = accrue_interest(
        account.accountType,
        Decimal(account.borrowedBalance or 0),
        Decimal(account.interestAccrued or 0),
        account.interestAccruedAt,
    )
    return account_metrics(
        account_type=account_type,
        cash=Decimal(account.cashBalance),
        gross=gross,
        borrowed=Decimal(account.borrowedBalance or 0),
        interest=interest,
    )


async def place_order(
    db: AsyncSession,
    *,
    user_id: str,
    account_type: str = "cash",
    symbol: str,
    asset_type: str,
    side: str,
    order_type: str,
    qty: float,
    limit_price: float | None = None,
    stop_price: float | None = None,
    emotion_tags: list[str] | None = None,
    invalidation_note: str | None = None,
    strategy_id: str | None = None,
    risk_snapshot: dict | None = None,
) -> PaperOrder:
    if not (qty > 0):
        raise AppError("Invalid quantity", code="INVALID_QTY", status_code=400)
    sym = normalize_symbol(symbol, asset_type)
    q = _dec(qty) or Decimal("0")
    await ensure_account(db, user_id, account_type)

    if order_type == "limit" and not (limit_price and limit_price > 0):
        raise AppError("limitPrice required", code="INVALID_LIMIT", status_code=400)
    if order_type == "stop" and not (stop_price and stop_price > 0):
        raise AppError("stopPrice required", code="INVALID_STOP", status_code=400)

    now = datetime.now(timezone.utc)
    order = PaperOrder(
        id=new_id(),
        userId=user_id,
        accountType=account_type,
        symbol=sym,
        assetType=asset_type,
        side=side,
        type=order_type,
        qty=q,
        limitPrice=_dec(limit_price),
        stopPrice=_dec(stop_price),
        status="pending",
        emotionTags=emotion_tags or [],
        invalidationNote=invalidation_note,
        strategyId=strategy_id,
        riskSnapshot=risk_snapshot,
        createdAt=now,
        updatedAt=now,
    )
    db.add(order)
    await db.flush()

    if order_type == "market":
        quote = await get_quote(sym, asset_type)
        fill_price = _dec(quote["price"]) or Decimal("0")
        if fill_price <= 0:
            raise AppError("Invalid market price", code="NO_QUOTE", status_code=400)
        await record_trade_notify(
            db,
            user_id=user_id,
            order_id=order.id,
            kind="placed",
            symbol=sym,
            asset_type=asset_type,
            side=side,
            qty=q,
            price=fill_price,
        )
        return await _apply_fill(
            db,
            user_id=user_id,
            account_type=account_type,
            symbol=sym,
            asset_type=asset_type,
            side=side,
            qty=q,
            fill_price=fill_price,
            order=order,
        )

    if side == "buy":
        metrics = await _buying_power(db, user_id, account_type)
        reserve_price = _dec(limit_price if order_type == "limit" else stop_price)
        if reserve_price is not None and float(metrics["buyingPower"]) + 1e-8 < float(
            q * reserve_price
        ):
            raise AppError("Insufficient cash", code="INSUFFICIENT_CASH", status_code=400)
    else:
        res = await db.execute(
            select(PaperPosition).where(
                PaperPosition.userId == user_id,
                PaperPosition.accountType == account_type,
                PaperPosition.symbol == sym,
                PaperPosition.assetType == asset_type,
            )
        )
        pos = res.scalar_one_or_none()
        held = float(pos.qty) if pos else 0.0
        pending = await db.execute(
            select(PaperOrder).where(
                PaperOrder.userId == user_id,
                PaperOrder.accountType == account_type,
                PaperOrder.symbol == sym,
                PaperOrder.assetType == asset_type,
                PaperOrder.side == "sell",
                PaperOrder.status == "pending",
            )
        )
        reserved = sum(float(o.qty) for o in pending.scalars())
        if held - reserved + 1e-8 < float(q):
            raise AppError(
                "Insufficient position",
                code="INSUFFICIENT_POSITION",
                status_code=400,
            )

    placed_price = _dec(limit_price if order_type == "limit" else stop_price)
    await record_trade_notify(
        db,
        user_id=user_id,
        order_id=order.id,
        kind="placed",
        symbol=sym,
        asset_type=asset_type,
        side=side,
        qty=q,
        price=placed_price,
    )
    await db.commit()
    await db.refresh(order)
    return order


def should_trigger_pending(
    *,
    order_type: str,
    side: str,
    price: float,
    limit_price: float | None,
    stop_price: float | None,
) -> bool:
    if order_type == "limit":
        if limit_price is None:
            return False
        return price <= limit_price if side == "buy" else price >= limit_price
    if order_type == "stop":
        if stop_price is None:
            return False
        return price >= stop_price if side == "buy" else price <= stop_price
    return False


async def fill_pending_order(
    db: AsyncSession, order_id: str, fill_price: float
) -> PaperOrder | None:
    order = await db.get(PaperOrder, order_id)
    if not order or order.status != "pending":
        return None
    return await _apply_fill(
        db,
        user_id=order.userId,
        account_type=order.accountType,
        symbol=order.symbol,
        asset_type=order.assetType,
        side=order.side,
        qty=Decimal(order.qty),
        fill_price=_dec(fill_price) or Decimal("0"),
        order=order,
    )


async def cancel_order(db: AsyncSession, user_id: str, order_id: str) -> PaperOrder:
    order = await db.get(PaperOrder, order_id)
    if not order or order.userId != user_id:
        raise AppError("Not found", code="NOT_FOUND", status_code=404)
    if order.status != "pending":
        raise AppError("Order not cancellable", code="NOT_CANCELLABLE", status_code=400)
    order.status = "cancelled"
    await db.commit()
    await db.refresh(order)
    return order


async def modify_order(
    db: AsyncSession,
    *,
    user_id: str,
    order_id: str,
    qty: float,
    limit_price: float | None = None,
    stop_price: float | None = None,
) -> PaperOrder:
    """Amend pending paper order qty / trigger price (type & side unchanged)."""
    order = await db.get(PaperOrder, order_id)
    if not order or order.userId != user_id:
        raise AppError("Order not found", code="NOT_FOUND", status_code=404)
    if order.status != "pending":
        raise AppError(
            "Only pending orders can be modified",
            code="NOT_PENDING",
            status_code=400,
        )

    if not (qty > 0):
        raise AppError("Invalid quantity", code="INVALID_QTY", status_code=400)
    q = _dec(qty) or Decimal("0")

    next_limit = float(order.limitPrice) if order.limitPrice is not None else None
    next_stop = float(order.stopPrice) if order.stopPrice is not None else None

    if order.type == "limit":
        if not (limit_price is not None and limit_price > 0):
            raise AppError("limitPrice required", code="INVALID_LIMIT", status_code=400)
        next_limit = limit_price
    if order.type == "stop":
        if not (stop_price is not None and stop_price > 0):
            raise AppError("stopPrice required", code="INVALID_STOP", status_code=400)
        next_stop = stop_price

    if order.side == "buy":
        metrics = await _buying_power(db, user_id, order.accountType)
        reserve = (
            float(next_limit or 0)
            if order.type == "limit"
            else float(next_stop or 0)
            if order.type == "stop"
            else 0.0
        )
        if reserve > 0 and float(metrics["buyingPower"]) + 1e-8 < qty * reserve:
            raise AppError("Insufficient cash", code="INSUFFICIENT_CASH", status_code=400)
    else:
        res = await db.execute(
            select(PaperPosition).where(
                PaperPosition.userId == user_id,
                PaperPosition.accountType == order.accountType,
                PaperPosition.symbol == order.symbol,
                PaperPosition.assetType == order.assetType,
            )
        )
        pos = res.scalar_one_or_none()
        held = float(pos.qty) if pos else 0.0
        pending = await db.execute(
            select(PaperOrder).where(
                PaperOrder.userId == user_id,
                PaperOrder.accountType == order.accountType,
                PaperOrder.symbol == order.symbol,
                PaperOrder.assetType == order.assetType,
                PaperOrder.side == "sell",
                PaperOrder.status == "pending",
                PaperOrder.id != order.id,
            )
        )
        reserved = sum(float(o.qty) for o in pending.scalars())
        if held - reserved + 1e-8 < qty:
            raise AppError(
                "Insufficient position",
                code="INSUFFICIENT_POSITION",
                status_code=400,
            )

    order.qty = q
    order.limitPrice = _dec(next_limit) if order.type == "limit" else None
    order.stopPrice = _dec(next_stop) if order.type == "stop" else None
    order.updatedAt = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(order)

    try:
        quote = await get_quote(order.symbol, order.assetType)
        price = float(quote.get("price") or 0)
        if price > 0 and should_trigger_pending(
            order_type=order.type,
            side=order.side,
            price=price,
            limit_price=next_limit,
            stop_price=next_stop,
        ):
            filled = await fill_pending_order(db, order.id, price)
            if filled:
                return filled
    except AppError:
        raise
    except Exception:  # noqa: BLE001
        pass

    return order
