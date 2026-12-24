"""Paper trade bell events — mirror of src/lib/trading/trade-notify.ts."""

from __future__ import annotations

import logging
from decimal import Decimal
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.ids import new_id
from app.models.paper import TradeNotify

log = logging.getLogger(__name__)

TRADE_NOTIFY_LIST_CAP = 20


def trade_notify_create_data(
    *,
    user_id: str,
    order_id: str,
    kind: str,
    symbol: str,
    asset_type: str,
    side: str,
    qty: float | Decimal,
    price: float | Decimal | None = None,
    reject_reason: str | None = None,
) -> dict[str, Any]:
    """Pure payload builder (for tests / callers)."""
    return {
        "userId": user_id,
        "orderId": order_id,
        "kind": kind,
        "symbol": symbol,
        "assetType": asset_type,
        "side": side,
        "qty": Decimal(str(qty)),
        "price": Decimal(str(price)) if price is not None else None,
        "rejectReason": reject_reason,
    }


async def record_trade_notify(
    db: AsyncSession,
    *,
    user_id: str,
    order_id: str,
    kind: str,
    symbol: str,
    asset_type: str,
    side: str,
    qty: float | Decimal,
    price: float | Decimal | None = None,
    reject_reason: str | None = None,
) -> None:
    """
    Append a trade bell event. Never raises — trading must not fail on notify.
    Uses a savepoint so a notify failure does not roll back the order.
    """
    if kind not in {"placed", "filled", "rejected"}:
        log.warning("[trade-notify] skip unknown kind=%s order=%s", kind, order_id)
        return
    try:
        async with db.begin_nested():
            data = trade_notify_create_data(
                user_id=user_id,
                order_id=order_id,
                kind=kind,
                symbol=symbol,
                asset_type=asset_type,
                side=side,
                qty=qty,
                price=price,
                reject_reason=reject_reason,
            )
            db.add(TradeNotify(id=new_id(), **data))
    except Exception:  # noqa: BLE001
        log.exception(
            "[trade-notify] failed kind=%s order=%s user=%s",
            kind,
            order_id,
            user_id,
        )
