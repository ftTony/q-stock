"""Delete learn articles by slug list JSON, then rebuild snapshot.

Usage: uv run python -m app.cli.learn_prune slugs.json [--dry]
JSON: { "slugs": ["a", "b"] } or ["a", "b"]
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import delete, select

from app.core.db import SessionLocal
from app.models.learn import LearnArticle
from app.services.learn_snapshot import rebuild_learn_snapshot


def _load_slugs(path: Path) -> list[str]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, list):
        return [str(s) for s in raw]
    if isinstance(raw, dict) and isinstance(raw.get("slugs"), list):
        return [str(s) for s in raw["slugs"]]
    raise ValueError("JSON must be a string array or { slugs: [] }")


async def _run(path: Path, dry: bool) -> int:
    slugs = _load_slugs(path)
    async with SessionLocal() as db:
        res = await db.execute(
            select(LearnArticle.slug, LearnArticle.status).where(
                LearnArticle.slug.in_(slugs)
            )
        )
        existing = list(res.all())
        print(f"[learn-prune] matched {len(existing)}/{len(slugs)}")
        for slug, status in existing:
            print(f"  - {slug} ({status})")
        missing = sorted(set(slugs) - {s for s, _ in existing})
        if missing:
            print(f"  missing in DB: {', '.join(missing)}")
        if dry:
            print("[learn-prune] dry run — nothing deleted")
            return 0
        result = await db.execute(
            delete(LearnArticle).where(LearnArticle.slug.in_(slugs))
        )
        await db.flush()
        count = await rebuild_learn_snapshot(db)
        await db.commit()
        print(f"[learn-prune] deleted {result.rowcount} articles")
        print(f"[learn-prune] snapshot rebuilt with {count} articles")
        return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Prune merged learn slugs + rebuild snapshot")
    p.add_argument("json_path", type=Path)
    p.add_argument("--dry", action="store_true")
    args = p.parse_args(argv)
    if not args.json_path.is_file():
        print(f"file not found: {args.json_path}", file=sys.stderr)
        return 1
    try:
        return asyncio.run(_run(args.json_path, args.dry))
    except Exception as exc:  # noqa: BLE001
        print(f"[learn-prune] failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
