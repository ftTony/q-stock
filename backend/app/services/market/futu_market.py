"""Futu OpenAPI: history klines + US/HK option chain (parity with TS futu.ts / futu-options)."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote

from app.services.market.futu_http import futu_configured, futu_request
from app.services.market.futu_kline_range import (
    history_kline_date_bounds,
    parse_kline_row,
)
from app.services.market.session import apply_active_extended_price, resolve_active_session
from app.services.market.symbols import normalize_symbol, to_futu_symbol

log = logging.getLogger(__name__)

KLINE_PAGE_SIZE = 370
KLINE_MAX_PAGES = 20

# Futu ktype: 1=1m, 6=5m, 2=day, 3=week, 4=month
_KTYPE = {"T": 1, "1": 1, "5": 6, "D": 2, "W": 3, "M": 4, "Q": 2, "Y": 2}


def _session_quote(
    price: Any,
    change_val: Any,
    change_rate: Any,
    high: Any = None,
    low: Any = None,
    volume: Any = None,
) -> dict[str, Any] | None:
    try:
        p = float(price or 0)
    except (TypeError, ValueError):
        return None
    if not (p > 0):
        return None
    out: dict[str, Any] = {
        "price": p,
        "change": float(change_val or 0),
        "percentChange": float(change_rate or 0),
    }
    try:
        h = float(high or 0)
        if h > 0:
            out["high"] = h
    except (TypeError, ValueError):
        pass
    try:
        lo = float(low or 0)
        if lo > 0:
            out["low"] = lo
    except (TypeError, ValueError):
        pass
    try:
        vol = float(volume or 0)
        if vol > 0:
            out["volume"] = vol
    except (TypeError, ValueError):
        pass
    return out


async def futu_quote(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if asset_type == "crypto":
        raise RuntimeError("Futu does not support crypto")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")

    normalized = normalize_symbol(symbol, asset_type)
    code = to_futu_symbol(normalized, asset_type)
    data = await futu_request(
        "POST",
        "/api/v1.0/quote/snapshot",
        body={"code_list": [code]},
        store=store,
    )
    rows = (data or {}).get("snapshot_list") or []
    if not rows:
        raise RuntimeError(f"No Futu quote for {code}")
    snap = rows[0]
    price = float(snap.get("last_price") or 0)
    if not (price > 0):
        raise RuntimeError(f"No Futu quote for {code}")
    prev = float(snap.get("prev_close_price") or 0)
    change = price - prev
    pct = (change / prev * 100) if prev else 0.0
    ts = _ms_to_sec(snap.get("update_time"))

    pre = post = overnight = None
    if asset_type == "stock":
        pre = _session_quote(
            snap.get("pre_price"),
            snap.get("pre_change_val"),
            snap.get("pre_change_rate"),
            snap.get("pre_high_price"),
            snap.get("pre_low_price"),
            snap.get("pre_volume"),
        )
        post = _session_quote(
            snap.get("after_price"),
            snap.get("after_change_val"),
            snap.get("after_change_rate"),
            snap.get("after_high_price"),
            snap.get("after_low_price"),
            snap.get("after_volume"),
        )
        overnight = _session_quote(
            snap.get("overnight_price"),
            snap.get("overnight_change_val"),
            snap.get("overnight_change_rate"),
            snap.get("overnight_high_price"),
            snap.get("overnight_low_price"),
            snap.get("overnight_volume"),
        )

    name = (
        str(snap.get("sc_name") or snap.get("name") or snap.get("tc_name") or "").strip()
        or None
    )
    quote: dict[str, Any] = {
        "symbol": normalized,
        "assetType": asset_type,
        "price": price,
        "change": change,
        "percentChange": pct,
        "changePercent": pct,
        "high": float(snap.get("high_price") or price),
        "low": float(snap.get("low_price") or price),
        "open": float(snap.get("open_price") or price),
        "previousClose": prev,
        "timestamp": ts,
        "asOf": ts,
        "source": "futu",
    }
    vol = float(snap.get("volume") or 0)
    if vol > 0:
        quote["volume"] = vol
    if name:
        quote["name"] = name
    # Rail stats / L1 — Futu snapshot already carries these; Finnhub metrics
    # are often empty for CN/HK so map here instead of leaving "—".
    _apply_snapshot_extras(quote, snap)
    if pre:
        quote["preMarket"] = pre
    if post:
        quote["postMarket"] = post
    if overnight:
        quote["overnight"] = overnight
    if asset_type == "stock":
        quote["activeSession"] = resolve_active_session(
            pre=pre, post=post, overnight=overnight
        )
        quote = apply_active_extended_price(quote)
    return quote


def _snap_num(
    snap: dict[str, Any], *keys: str, allow_signed: bool = False
) -> float | None:
    for key in keys:
        raw = snap.get(key)
        if raw is None or raw == "":
            continue
        try:
            v = float(raw)
        except (TypeError, ValueError):
            continue
        if v != v:  # NaN
            continue
        if allow_signed:
            if v != 0:
                return v
        elif v > 0:
            return v
    return None


def _apply_snapshot_extras(quote: dict[str, Any], snap: dict[str, Any]) -> None:
    turnover = _snap_num(snap, "turnover")
    if turnover is not None:
        quote["turnover"] = turnover
    bid = _snap_num(snap, "bid_price")
    if bid is not None:
        quote["bid"] = bid
    ask = _snap_num(snap, "ask_price")
    if ask is not None:
        quote["ask"] = ask
    bid_vol = _snap_num(snap, "bid_vol")
    if bid_vol is not None:
        quote["bidSize"] = bid_vol
    ask_vol = _snap_num(snap, "ask_vol")
    if ask_vol is not None:
        quote["askSize"] = ask_vol
    # Prefer free-float / circular cap when present; else total.
    mkt = _snap_num(snap, "circular_market_val", "total_market_val")
    if mkt is not None:
        quote["marketCap"] = mkt
    pe = _snap_num(snap, "pe_ttm_ratio", allow_signed=True)
    if pe is not None:
        quote["peTtm"] = pe
    pe_static = _snap_num(snap, "pe_ratio", allow_signed=True)
    if pe_static is not None:
        quote["peStatic"] = pe_static
    pb = _snap_num(snap, "pb_ratio", allow_signed=True)
    if pb is not None:
        quote["pb"] = pb
    hi52 = _snap_num(snap, "highest52weeks_price")
    if hi52 is not None:
        quote["week52High"] = hi52
    lo52 = _snap_num(snap, "lowest52weeks_price")
    if lo52 is not None:
        quote["week52Low"] = lo52
    beta = _snap_num(snap, "beta", allow_signed=True)
    if beta is not None:
        quote["beta"] = beta
    shares = _snap_num(snap, "outstanding_shares", "issued_shares")
    if shares is not None:
        quote["sharesOutstanding"] = shares
    amp = _snap_num(snap, "amplitude", allow_signed=True)
    if amp is not None:
        quote["amplitude"] = amp


def _ms_to_sec(ms: Any) -> int:
    try:
        n = float(ms)
    except (TypeError, ValueError):
        return int(datetime.now(tz=timezone.utc).timestamp())
    if n > 1e12:
        return int(n // 1000)
    return int(n)


def _aggregate(bars: list[dict[str, Any]], kind: str) -> list[dict[str, Any]]:
    if not bars or kind not in {"Q", "Y"}:
        return bars
    groups: dict[str, list[dict[str, Any]]] = {}
    for bar in sorted(bars, key=lambda b: b["time"]):
        dt = datetime.fromtimestamp(bar["time"], tz=timezone.utc)
        key = (
            str(dt.year)
            if kind == "Y"
            else f"{dt.year}-Q{dt.month // 3 + 1}"
        )
        groups.setdefault(key, []).append(bar)
    out: list[dict[str, Any]] = []
    for group in groups.values():
        first, last = group[0], group[-1]
        out.append(
            {
                "time": first["time"],
                "open": first["open"],
                "high": max(g["high"] for g in group),
                "low": min(g["low"] for g in group),
                "close": last["close"],
                "volume": sum(g["volume"] for g in group),
            }
        )
    return out


async def futu_candles(
    symbol: str,
    asset_type: str,
    *,
    resolution: str,
    frm: int,
    to: int,
    adjust: str = "forward",
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    if asset_type == "crypto":
        raise RuntimeError("Futu does not support crypto")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")

    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    ktype = _KTYPE.get(resolution, 2)
    # Futu rehab: 0 = no adjust, 1 = forward (前复权), 2 = backward (后复权).
    autype = 0 if adjust == "none" else 2 if adjust == "backward" else 1
    path = f"/api/v1.0/quote/{quote(code, safe='')}/history-kline"
    by_time: dict[int, dict[str, Any]] = {}
    start_ymd, end_ymd = history_kline_date_bounds(
        frm, to, asset_type=asset_type, ktype=ktype
    )
    # Range mode: keep start/end fixed; pass next_time to advance (Futu docs).
    next_time: int | None = None

    for _ in range(KLINE_MAX_PAGES):
        query: dict[str, Any] = {
            "start": start_ymd,
            "end": end_ymd,
            "ktype": ktype,
            "autype": autype,
            "num": KLINE_PAGE_SIZE,
        }
        if next_time:
            query["next_time"] = next_time
        data = await futu_request("GET", path, query=query, store=store)
        rows = (data or {}).get("kline_list") or []
        for row in rows:
            if not isinstance(row, dict):
                continue
            bar = parse_kline_row(row, frm=frm, to=to)
            if bar:
                by_time[bar["time"]] = bar

        cursor = int((data or {}).get("next_time") or 0)
        if cursor <= 0 or not rows:
            break
        if next_time is not None and cursor <= next_time:
            break
        next_time = cursor

    # Tip: always merge cur-kline for minute bars (in-progress + pagination tip).
    if ktype in {1, 6}:
        try:
            cur = await futu_request(
                "GET",
                f"/api/v1.0/quote/{quote(code, safe='')}/cur-kline",
                query={
                    "num": min(370, max(50, KLINE_PAGE_SIZE)),
                    "ktype": ktype,
                    "autype": autype,
                },
                store=store,
            )
            for row in (cur or {}).get("kline_list") or []:
                if not isinstance(row, dict):
                    continue
                bar = parse_kline_row(row, frm=frm, to=to)
                if bar:
                    by_time[bar["time"]] = bar
        except Exception as exc:  # noqa: BLE001
            log.debug("[futu] cur-kline: %s", exc)

    bars = sorted(by_time.values(), key=lambda b: b["time"])
    if resolution in {"Q", "Y"}:
        bars = _aggregate(bars, resolution)
    if not bars:
        raise RuntimeError(f"Futu returned no klines for {code}")
    return bars


def _num_or_null(v: Any) -> float | None:
    try:
        n = float(v)
    except (TypeError, ValueError):
        return None
    return n if n == n and n > 0 else None


async def futu_option_expiries(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> list[str]:
    if asset_type not in {"stock", "hk"}:
        raise RuntimeError("Futu options are US/HK only")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")
    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    data = await futu_request(
        "GET",
        f"/api/v1.0/quote/{quote(code, safe='')}/option-expiration",
        store=store,
    )
    out = [
        str(e.get("strike_time") or "").strip()
        for e in (data or {}).get("expiration_list") or []
        if str(e.get("strike_time") or "").strip()
    ]
    out = [d for d in out if len(d) == 10 and d[4] == "-" and d[7] == "-"]
    if not out:
        raise RuntimeError(f"No Futu option expiries for {code}")
    return out[:24]


async def futu_option_stats(
    symbol: str,
    asset_type: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    data = await futu_request(
        "GET",
        f"/api/v1.0/quote/{quote(code, safe='')}/option-chain-statistic",
        store=store,
    )
    by_expiry: dict[str, dict[str, Any]] = {}
    for item in (data or {}).get("items") or []:
        ymd = str(item.get("strike_date") or "").strip()
        if len(ymd) != 10:
            continue
        call_v = _num_or_null(item.get("call_volume"))
        put_v = _num_or_null(item.get("put_volume"))
        nxt = {
            "iv": _num_or_null(item.get("iv")),
            "expectedMove": _num_or_null(item.get("expected_move")),
            "callVolume": call_v,
            "putVolume": put_v,
        }
        prev = by_expiry.get(ymd)
        if not prev or ((call_v or 0) + (put_v or 0)) > (
            (prev.get("callVolume") or 0) + (prev.get("putVolume") or 0)
        ):
            by_expiry[ymd] = nxt
    return {
        "underlyingIv": _num_or_null((data or {}).get("underlying_iv")),
        "underlyingHv": _num_or_null((data or {}).get("underlying_hv")),
        "byExpiry": by_expiry,
    }


async def futu_option_chain(
    symbol: str,
    asset_type: str,
    expiry_ymd: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    if asset_type not in {"stock", "hk"}:
        raise RuntimeError("Futu options are US/HK only")
    if not futu_configured(store):
        raise RuntimeError("Futu credentials not configured")
    if len(expiry_ymd.strip()) != 10:
        raise RuntimeError("Invalid option expiry")

    code = to_futu_symbol(normalize_symbol(symbol, asset_type), asset_type)
    data = await futu_request(
        "GET",
        f"/api/v1.0/quote/{quote(code, safe='')}/option-chain",
        query={"start": expiry_ymd, "end": expiry_ymd},
        store=store,
    )
    contracts = [
        c
        for c in (data or {}).get("option_chain") or []
        if c.get("code") and float(c.get("strike_price") or 0) > 0
    ]
    if not contracts:
        raise RuntimeError(f"No Futu option contracts for {code} @ {expiry_ymd}")

    calls_raw: list[dict[str, Any]] = []
    puts_raw: list[dict[str, Any]] = []
    for c in contracts:
        strike = float(c.get("strike_price") or 0)
        side = "put" if str(c.get("option_type") or "").upper() == "PUT" else "call"
        row = {"symbol": str(c["code"]), "strike": strike, "side": side}
        (puts_raw if side == "put" else calls_raw).append(row)

    calls_raw.sort(key=lambda r: r["strike"])
    puts_raw.sort(key=lambda r: r["strike"])
    codes = [r["symbol"] for r in calls_raw + puts_raw]
    quote_map: dict[str, dict[str, Any]] = {}

    try:
        for i in range(0, len(codes), 80):
            chunk = codes[i : i + 80]
            snap = await futu_request(
                "POST",
                "/api/v1.0/quote/snapshot",
                body={"code_list": chunk},
                store=store,
            )
            for s in (snap or {}).get("snapshot_list") or []:
                sym = s.get("code")
                if not sym:
                    continue
                last = float(s.get("last_price") or 0)
                prev = float(s.get("prev_close_price") or 0)
                iv = float(s.get("option_implied_volatility") or 0)
                bid = float(s.get("bid_price") or 0)
                ask = float(s.get("ask_price") or 0)
                quote_map[str(sym)] = {
                    "symbol": str(sym),
                    "strike": float(s.get("option_strike_price") or 0) or 0,
                    "last": last,
                    "prevClose": prev,
                    "chgPct": ((last - prev) / prev * 100) if prev > 0 else None,
                    "iv": iv if iv > 0 else None,
                    "oi": float(s.get("option_open_interest") or 0),
                    "volume": float(s.get("volume") or 0),
                    "bid": bid if bid > 0 else None,
                    "ask": ask if ask > 0 else None,
                    "bidVol": float(s.get("bid_vol") or 0) or None,
                    "askVol": float(s.get("ask_vol") or 0) or None,
                    "bidAskRatio": _num_or_null(s.get("bid_ask_ratio")),
                    "open": float(s.get("open_price") or 0) or None,
                    "high": float(s.get("high_price") or 0) or None,
                    "low": float(s.get("low_price") or 0) or None,
                }
    except Exception as exc:  # noqa: BLE001
        log.warning("[futu] option snapshot failed: %s", exc)

    def to_rows(raw: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for c in raw:
            q = quote_map.get(c["symbol"])
            if q:
                out.append({**q, "strike": q["strike"] if q["strike"] > 0 else c["strike"]})
            else:
                out.append(
                    {
                        "symbol": c["symbol"],
                        "strike": c["strike"],
                        "last": 0,
                        "prevClose": 0,
                        "chgPct": None,
                        "iv": None,
                        "oi": 0,
                        "volume": 0,
                    }
                )
        return out

    return {
        "expiry": expiry_ymd,
        "calls": to_rows(calls_raw),
        "puts": to_rows(puts_raw),
        "source": "futu",
    }
