"""Create a Pro redeem code. Usage: uv run python -m app.cli.create_redeem_code [CODE] [days] [max]"""

from __future__ import annotations

import argparse
import asyncio
import secrets
import sys

from app.core.db import SessionLocal
from app.core.ids import new_id
from app.models.social import RedeemCode


async def _run(code: str, days: int, max_redemptions: int) -> int:
    async with SessionLocal() as db:
        row = RedeemCode(
            id=new_id(),
            code=code,
            plan="pro",
            days=days,
            maxRedemptions=max_redemptions,
            redemptionCount=0,
            note="app.cli.create_redeem_code",
        )
        db.add(row)
        await db.commit()
        print(
            "Created redeem code:",
            {
                "code": row.code,
                "days": row.days,
                "maxRedemptions": row.maxRedemptions,
            },
        )
        return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Create a Pro redeem code")
    p.add_argument(
        "code",
        nargs="?",
        default=None,
        help="Code (default: PRO-<random>)",
    )
    p.add_argument("days", nargs="?", type=int, default=30)
    p.add_argument("max_redemptions", nargs="?", type=int, default=1)
    args = p.parse_args(argv)
    if args.days < 1 or args.max_redemptions < 1:
        print("days and max_redemptions must be >= 1", file=sys.stderr)
        return 1
    code = (args.code or f"PRO-{secrets.token_hex(4)}").strip().upper()
    if not code or len(code) > 64:
        print("invalid code", file=sys.stderr)
        return 1
    return asyncio.run(_run(code, args.days, args.max_redemptions))


if __name__ == "__main__":
    raise SystemExit(main())
