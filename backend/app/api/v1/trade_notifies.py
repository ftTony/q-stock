"""Trade notify list / read — mirror of Next /api/trade-notifies."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import desc, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import enforce_rate_limit, require_user
from app.core.db import get_db
from app.models.paper import TradeNotify
from app.models.user import User
from app.services.trade_notify import TRADE_NOTIFY_LIST_CAP

router = APIRouter(dependencies=[Depends(enforce_rate_limit)])


def _item_dict(n: TradeNotify) -> dict:
    return {
        "id": n.id,
        "orderId": n.orderId,
        "kind": n.kind,
        "symbol": n.symbol,
        "assetType": n.assetType,
        "side": n.side,
        "qty": float(n.qty),
        "price": float(n.price) if n.price is not None else None,
        "rejectReason": n.rejectReason,
        "createdAt": n.createdAt.isoformat() if n.createdAt else None,
        "readAt": n.readAt.isoformat() if n.readAt else None,
    }


class MarkReadBody(BaseModel):
    ids: list[str] | None = Field(default=None, max_length=50)
    all: bool | None = None

    @model_validator(mode="after")
    def require_ids_or_all(self) -> MarkReadBody:
        if self.all is True:
            return self
        if self.ids is not None and len(self.ids) > 0:
            return self
        raise ValueError("Provide all:true or non-empty ids")


@router.get("/trade-notifies")
async def list_trade_notifies(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    items_res = await db.execute(
        select(TradeNotify)
        .where(TradeNotify.userId == user.id)
        .order_by(desc(TradeNotify.createdAt))
        .limit(TRADE_NOTIFY_LIST_CAP)
    )
    items = list(items_res.scalars())
    unread = await db.scalar(
        select(func.count())
        .select_from(TradeNotify)
        .where(TradeNotify.userId == user.id, TradeNotify.readAt.is_(None))
    )
    return {
        "unreadCount": int(unread or 0),
        "items": [_item_dict(n) for n in items],
    }


@router.post("/trade-notifies/read")
async def mark_trade_notifies_read(
    body: MarkReadBody,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
) -> dict:
    now = datetime.now(timezone.utc)
    if body.all:
        result = await db.execute(
            update(TradeNotify)
            .where(TradeNotify.userId == user.id, TradeNotify.readAt.is_(None))
            .values(readAt=now)
        )
        await db.commit()
        return {"updated": int(result.rowcount or 0)}

    assert body.ids is not None
    result = await db.execute(
        update(TradeNotify)
        .where(
            TradeNotify.userId == user.id,
            TradeNotify.id.in_(body.ids),
            TradeNotify.readAt.is_(None),
        )
        .values(readAt=now)
    )
    await db.commit()
    return {"updated": int(result.rowcount or 0)}
