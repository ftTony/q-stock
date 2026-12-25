"""Close-push body formatting (parity with format-close-body.ts)."""

from __future__ import annotations

from typing import Any


def _fmt_price(n: float) -> str:
    if abs(n) >= 1000:
        return f"{n:.1f}"
    if abs(n) >= 1:
        return f"{n:.2f}"
    return f"{n:.4f}"


def _fmt_pct(n: float) -> str:
    sign = "+" if n > 0 else ""
    return f"{sign}{n:.2f}%"


def format_close_push_body(rows: list[dict[str, Any]], max_symbols: int = 6) -> str:
    parts: list[str] = []
    for row in rows[:max_symbols]:
        price = row.get("price")
        sym = str(row.get("symbol") or "")
        if price is None or not isinstance(price, (int, float)):
            parts.append(f"{sym} —")
            continue
        pct = row.get("percentChange")
        pct_s = (
            f" {_fmt_pct(float(pct))}"
            if isinstance(pct, (int, float))
            else ""
        )
        parts.append(f"{sym} {_fmt_price(float(price))}{pct_s}")
    more = f" · +{len(rows) - max_symbols}" if len(rows) > max_symbols else ""
    return " · ".join(parts) + more


def close_push_title(locale: str | None) -> str:
    loc = (locale or "").replace("-", "_")
    if loc == "en":
        return "US close · Watchlist"
    if loc in {"zh_TW", "zhTW"}:
        return "美股收盤 · 自選"
    return "美股收盘 · 自选"
