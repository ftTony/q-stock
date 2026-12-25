"""Watchlist close push — real Web Push delivery (parity with Node)."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.db import SessionLocal
from app.core.ids import new_id
from app.core.settings import get_settings
from app.models.alerts import WatchlistClosePushLog
from app.models.push import PushSubscription
from app.models.user import User
from app.models.watchlist import WatchlistItem
from app.services.market.facade import get_quotes
from app.services.market.session import is_us_market_close_window, us_trade_date
from app.services.market_creds import load_user_market_creds
from app.services.push_format import close_push_title, format_close_push_body
from app.services.push_send import send_push_to_user
from app.services.push_vapid import is_push_configured
from app.worker.config import digest_window_minutes

log = logging.getLogger(__name__)


async def tick_watchlist_close_push() -> None:
    settings = get_settings()
    if not settings.watchlist_close_push_enabled:
        return
    if not is_push_configured():
        return

    start, end = digest_window_minutes(settings)
    if not is_us_market_close_window(start_minutes=start, end_minutes=end):
        return

    trade_date = us_trade_date()
    now = datetime.now(timezone.utc)

    async with SessionLocal() as db:
        sub_users = await db.execute(
            select(PushSubscription.userId).distinct().limit(80)
        )
        user_ids = [r[0] for r in sub_users.all()]
        if not user_ids:
            log.info("[close-push] no subscribers @ %s", trade_date)
            return

        sent = 0
        skipped = 0
        for user_id in user_ids[:50]:
            user = await db.get(User, user_id)
            if not user:
                skipped += 1
                continue

            wl = await db.execute(
                select(WatchlistItem)
                .where(
                    WatchlistItem.userId == user_id,
                    WatchlistItem.assetType == "stock",
                )
                .order_by(WatchlistItem.createdAt.asc())
                .limit(40)
            )
            items = list(wl.scalars().all())
            if not items:
                skipped += 1
                continue

            claim_id = new_id()
            try:
                db.add(
                    WatchlistClosePushLog(
                        id=claim_id,
                        userId=user_id,
                        tradeDate=trade_date,
                        itemCount=0,
                        sentAt=now,
                    )
                )
                await db.commit()
            except IntegrityError:
                await db.rollback()
                skipped += 1
                continue

            store = None
            try:
                store = await load_user_market_creds(db, user_id)
            except Exception:  # noqa: BLE001
                store = None

            quotes = await get_quotes(
                [{"symbol": i.symbol, "assetType": i.assetType} for i in items],
                store=store,
            )
            qmap = {f"{q.get('assetType')}:{q.get('symbol')}": q for q in quotes}
            rows: list[dict] = []
            for item in items:
                q = qmap.get(f"{item.assetType}:{item.symbol}") or {}
                price = q.get("price")
                pct = q.get("percentChange")
                rows.append(
                    {
                        "symbol": item.symbol,
                        "assetType": item.assetType,
                        "price": float(price)
                        if isinstance(price, (int, float))
                        else None,
                        "percentChange": float(pct)
                        if isinstance(pct, (int, float))
                        else None,
                    }
                )

            body = format_close_push_body(rows)
            if not body.strip():
                row = await db.get(WatchlistClosePushLog, claim_id)
                if row:
                    await db.delete(row)
                    await db.commit()
                skipped += 1
                continue

            try:
                result = await send_push_to_user(
                    db,
                    user_id,
                    title=close_push_title(getattr(user, "locale", None)),
                    body=body,
                    url="/watchlist",
                )
                if result["sent"] == 0:
                    row = await db.get(WatchlistClosePushLog, claim_id)
                    if row:
                        await db.delete(row)
                        await db.commit()
                    skipped += 1
                    continue

                row = await db.get(WatchlistClosePushLog, claim_id)
                if row:
                    row.itemCount = len(rows)
                    row.sentAt = datetime.now(timezone.utc)
                    await db.commit()
                sent += 1
                log.info(
                    "[close-push] user=%s items=%s devices=%s date=%s",
                    user_id,
                    len(rows),
                    result["sent"],
                    trade_date,
                )
            except Exception as exc:  # noqa: BLE001
                log.error("[close-push] send failed %s: %s", user_id, exc)
                row = await db.get(WatchlistClosePushLog, claim_id)
                if row:
                    await db.delete(row)
                    await db.commit()

        log.info(
            "[close-push] done date=%s sent=%s skipped=%s users=%s",
            trade_date,
            sent,
            skipped,
            len(user_ids[:50]),
        )
