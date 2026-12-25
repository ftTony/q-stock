"""Import learn articles from JSON. Usage: uv run python -m app.cli.learn_import path.json"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

from app.core.db import SessionLocal
from app.services.learn_import import upsert_learn_articles


def _load_items(path: Path) -> list[dict[str, Any]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, list):
        return raw
    if isinstance(raw, dict) and isinstance(raw.get("articles"), list):
        return raw["articles"]
    raise ValueError("JSON must be an array or { articles: [] }")


async def _run(path: Path) -> int:
    items = _load_items(path)
    async with SessionLocal() as db:
        result = await upsert_learn_articles(db, items)
    print("[learn] import", result)
    if result.get("errors"):
        for e in result["errors"]:
            print("[learn]", e, file=sys.stderr)
        return 1
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Import learn articles from JSON into DB + snapshot")
    p.add_argument("json_path", type=Path, help="Path to articles JSON")
    args = p.parse_args(argv)
    if not args.json_path.is_file():
        print(f"file not found: {args.json_path}", file=sys.stderr)
        return 1
    try:
        return asyncio.run(_run(args.json_path))
    except Exception as exc:  # noqa: BLE001
        print(f"[learn] failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
