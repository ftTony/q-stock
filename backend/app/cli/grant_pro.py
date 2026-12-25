"""Grant Pro by email. Usage: uv run python -m app.cli.grant_pro user@example.com [days]"""

from __future__ import annotations

import argparse
import asyncio
import sys

from sqlalchemy import select

from app.core.db import SessionLocal
from app.models.user import User
from app.services.billing_redeem import grant_pro_plan


async def _run(email: str, days: int) -> int:
    async with SessionLocal() as db:
        res = await db.execute(select(User).where(User.email == email))
        user = res.scalar_one_or_none()
        if not user:
            print(f"User not found: {email}", file=sys.stderr)
            return 1
        expires = await grant_pro_plan(
            db,
            user,
            days=days,
            source="admin_script",
            note=f"app.cli.grant_pro {email}",
        )
        await db.commit()
        print(
            "Granted Pro:",
            {
                "email": email,
                "days": days,
                "planExpiresAt": expires.isoformat() if expires else None,
            },
        )
        return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Grant Pro plan to a user by email")
    p.add_argument("email", help="User email")
    p.add_argument("days", nargs="?", type=int, default=30, help="Days (default 30)")
    args = p.parse_args(argv)
    if args.days < 1:
        print("days must be >= 1", file=sys.stderr)
        return 1
    return asyncio.run(_run(args.email.strip(), args.days))


if __name__ == "__main__":
    raise SystemExit(main())
