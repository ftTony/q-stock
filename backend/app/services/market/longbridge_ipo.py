"""Longbridge HK IPO lists by stage."""

from __future__ import annotations

from typing import Any, Literal

from app.services.market.longbridge_http import (
    has_longbridge_http_creds,
    longbridge_http_get,
)
from app.services.market.symbols import normalize_symbol

IpoStatus = Literal["listing", "listed", "filing"]

_ENDPOINTS: dict[IpoStatus, str] = {
    "filing": "/v1/ipo/subscriptions",
    "listing": "/v1/ipo/wait-listing",
    "listed": "/v1/ipo/listed",
}


def parse_ipo_status(raw: str | None) -> IpoStatus:
    if raw in {"listed", "filing", "listing"}:
        return raw  # type: ignore[return-value]
    return "listing"


def _str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _format_date(raw: Any) -> str:
    if raw is None or raw == "":
        return ""
    if isinstance(raw, (int, float)) and raw == raw and raw > 0:
        ms = raw if raw > 1e12 else raw * 1000
        from datetime import datetime, timezone

        return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%d")
    s = _str(raw)
    if len(s) == 8 and s.isdigit():
        return f"{s[:4]}-{s[4:6]}-{s[6:8]}"
    return s.replace(".", "-")[:10]


def _price_label(row: dict[str, Any]) -> str | None:
    price = _str(row.get("issue_price"))
    if not price or price in {"0", "0.000"}:
        return None
    cur = _str(row.get("issue_currency") or row.get("currency")) or "HKD"
    return f"发行价 {price} {cur}"


def _map_row(row: dict[str, Any], status: IpoStatus) -> dict[str, Any] | None:
    name = _str(row.get("name"))
    code = _str(row.get("code"))
    raw_sym = _str(row.get("symbol")) or code
    if not name and not raw_sym:
        return None
    bare = raw_sym.replace(".HK", "").replace(".US", "") or code
    symbol = normalize_symbol(bare, "hk")
    date = (
        _format_date(row.get("ipo_date"))
        or _format_date(row.get("sub_end_date"))
        or _format_date(row.get("sub_deadline"))
        or _format_date(row.get("result_date"))
    )
    content = _price_label(row)
    if status == "filing":
        end = _format_date(row.get("sub_end_date"))
        if end:
            content = f"{content} · 截止 {end}" if content else f"截止 {end}"
    if status == "listed":
        try:
            chg = float(row.get("ipo_change"))
        except (TypeError, ValueError):
            chg = 0.0
        if chg == chg and chg != 0:
            sign = "+" if chg > 0 else ""
            label = f"上市 {sign}{chg:.2f}%"
            content = f"{content} · {label}" if content else label
    return {
        "id": f"{status}:{_str(row.get('counter_id')) or symbol}",
        "symbol": symbol,
        "name": name or symbol,
        "date": date,
        "content": content,
        "assetType": "hk",
        "linkable": status == "listed",
        "status": status,
    }


def _rows_of(body: dict[str, Any]) -> list[dict[str, Any]]:
    d = body.get("data")
    if not isinstance(d, dict):
        return []
    if isinstance(d.get("list"), list):
        return [r for r in d["list"] if isinstance(r, dict)]
    if isinstance(d.get("ipos"), list):
        return [r for r in d["ipos"] if isinstance(r, dict)]
    return []


async def get_longbridge_ipo_list(
    status: IpoStatus,
    limit: int = 4,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not has_longbridge_http_creds(store):
        return []
    path = _ENDPOINTS[status]
    params: dict[str, str | int | None] = (
        {"page": 1, "size": limit} if status == "listed" else {}
    )
    body = await longbridge_http_get(path, params, store=store)
    if not isinstance(body, dict):
        return []
    code = body.get("code")
    if code is not None and code != 0:
        raise RuntimeError(body.get("message") or f"ipo {status} code {code}")
    items: list[dict[str, Any]] = []
    for row in _rows_of(body):
        mapped = _map_row(row, status)
        if mapped:
            items.append(mapped)
        if len(items) >= limit:
            break
    return items
