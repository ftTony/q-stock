"""Futu HK IPO — ipo-list + Recent IPOs plate (HK.LIST1290)."""

from __future__ import annotations

import asyncio
from typing import Any, Literal

from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.symbols import normalize_symbol

IpoStatus = Literal["listing", "listed", "filing"]

_REQUEST_TYPE: dict[str, int] = {
    "filing": 9,
    "listing": 10,
}
_LISTED_PLATE = "HK.LIST1290"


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
    if not s or s == "--":
        return ""
    if len(s) == 8 and s.isdigit():
        return f"{s[:4]}-{s[4:6]}-{s[6:8]}"
    return s.replace(".", "-")[:10]


def _price_content(row: dict[str, Any], status: IpoStatus) -> str | None:
    min_p = float(row.get("ipo_price_min") or 0)
    max_p = float(row.get("ipo_price_max") or 0)
    list_p = float(row.get("list_price") or 0)
    price: str | None = None
    if list_p > 0:
        price = f"招股 {list_p} HKD"
    elif min_p > 0 and max_p > 0 and min_p != max_p:
        price = f"招股 {min_p}-{max_p} HKD"
    elif min_p > 0 or max_p > 0:
        price = f"招股 {min_p or max_p} HKD"
    if status == "filing":
        end = _format_date(row.get("apply_end_timestamp")) or _format_date(
            row.get("apply_end_time")
        )
        if end:
            return f"{price} · 截止 {end}" if price else f"截止 {end}"
    return price


def _map_row(row: dict[str, Any], status: IpoStatus) -> dict[str, Any] | None:
    code = _str(row.get("code"))
    if not code:
        return None
    bare = code.replace("HK.", "") if code.upper().startswith("HK.") else code
    symbol = normalize_symbol(bare, "hk")
    name = _str(row.get("sc_name")) or _str(row.get("name")) or _str(row.get("tc_name")) or symbol
    date = (
        _format_date(row.get("list_timestamp"))
        or _format_date(row.get("list_time"))
        or _format_date(row.get("apply_end_timestamp"))
        or _format_date(row.get("apply_end_time"))
    )
    return {
        "id": f"futu:{status}:{code}",
        "symbol": symbol,
        "name": name,
        "date": date,
        "content": _price_content(row, status),
        "assetType": "hk",
        "linkable": status == "listed",
        "status": status,
    }


def _rows_of(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, list):
        return [r for r in data if isinstance(r, dict)]
    if isinstance(data, dict):
        if isinstance(data.get("list"), list):
            return [r for r in data["list"] if isinstance(r, dict)]
        if isinstance(data.get("ipo_list"), list):
            return [r for r in data["ipo_list"] if isinstance(r, dict)]
    return []


async def _listed_from_plate(
    limit: int,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    fetch_limit = min(50, max(limit * 4, 16))
    stock_data = await futu_request(
        "GET",
        "/api/v1.0/quote/plate-stock",
        query={"plate_code": _LISTED_PLATE, "limit": fetch_limit},
        store=store,
    )
    stock_list = (stock_data or {}).get("stock_list") or []
    candidates = []
    for s in stock_list:
        if not isinstance(s, dict) or not s.get("code"):
            continue
        t = (s.get("stock_type") or "STOCK").upper()
        if t in {"STOCK", "EQTY", ""}:
            candidates.append(s)
    if not candidates:
        return []

    codes = [s["code"] for s in candidates]
    basic_res, snap_res = await asyncio.gather(
        futu_request(
            "POST",
            "/api/v1.0/quote/stock-basicinfo",
            body={"code_list": codes},
            store=store,
        ),
        futu_request(
            "POST",
            "/api/v1.0/quote/snapshot",
            body={"code_list": codes},
            store=store,
        ),
    )
    basic_by = {
        b["code"]: b
        for b in ((basic_res or {}).get("basic_list") or [])
        if isinstance(b, dict) and b.get("code")
    }
    snap_by = {
        s["code"]: s
        for s in ((snap_res or {}).get("snapshot_list") or [])
        if isinstance(s, dict) and s.get("code")
    }

    ranked: list[tuple[float, dict[str, Any]]] = []
    for s in candidates:
        code = s["code"]
        basic = basic_by.get(code) or {}
        snap = snap_by.get(code) or {}
        listing_ms = float(basic.get("listing_date") or 0)
        state = (basic.get("state") or "NORMAL").upper()
        if state == "DELISTED":
            continue
        bare = code[3:] if code.upper().startswith("HK.") else code
        symbol = normalize_symbol(bare, "hk")
        name = (
            _str(basic.get("sc_name"))
            or _str(s.get("sc_name"))
            or _str(basic.get("name"))
            or _str(s.get("stock_name"))
            or symbol
        )
        last = float(snap.get("last_price") or 0)
        prev = float(snap.get("prev_close_price") or 0)
        content = None
        if prev > 0 and last == last:
            chg = ((last - prev) / prev) * 100
            sign = "+" if chg > 0 else ""
            content = f"上市 {sign}{chg:.2f}%"
        ranked.append(
            (
                listing_ms if listing_ms > 0 else 0.0,
                {
                    "id": f"futu:listed:{code}",
                    "symbol": symbol,
                    "name": name,
                    "date": _format_date(listing_ms),
                    "content": content,
                    "assetType": "hk",
                    "linkable": True,
                    "status": "listed",
                },
            )
        )
    ranked.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in ranked[:limit]]


async def get_futu_ipo_list(
    status: IpoStatus,
    limit: int = 4,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if not futu_configured(store):
        return []
    if status == "listed":
        return await _listed_from_plate(limit, store=store)
    request_type = _REQUEST_TYPE[status]
    data = await futu_request(
        "GET",
        "/api/v1.0/quote/ipo-list/hk",
        query={"request_type": request_type},
        store=store,
    )
    items: list[dict[str, Any]] = []
    for row in _rows_of(data):
        mapped = _map_row(row, status)
        if mapped:
            items.append(mapped)
        if len(items) >= limit:
            break
    return items
