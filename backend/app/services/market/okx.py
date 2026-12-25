"""OKX v5 public market API — crypto quotes / candles / search."""

from __future__ import annotations

import time
from typing import Any
from urllib.parse import urlencode

import httpx

from app.core.settings import get_settings
from app.services.market.creds_resolve import resolve_okx_creds
from app.services.market.providers import ProviderError
from app.services.market.symbols import normalize_symbol

# Candle bar map (parity with okx.ts)
_BAR_MAP = {
    "T": "1m",
    "1": "1m",
    "5": "5m",
    "D": "1D",
    "M": "1Mutc",
}


def _bases() -> list[str]:
    primary = (get_settings().okx_api_url or "https://www.okx.com").rstrip("/")
    bases = [primary]
    if "https://okx.com" not in bases:
        bases.append("https://okx.com")
    return bases


def to_inst_id(symbol: str) -> str:
    """OKX instId: BTC-USDT (strip USDT/USD from normalized BTCUSDT form)."""
    base = normalize_symbol(symbol, "crypto")
    for suf in ("USDT", "USD"):
        if base.endswith(suf) and len(base) > len(suf):
            base = base[: -len(suf)]
            break
    return f"{base}-USDT"


async def _okx_fetch(
    path: str,
    query: dict[str, str | int],
    *,
    store: dict[str, Any] | None = None,
) -> Any:
    qs = urlencode({k: str(v) for k, v in query.items()})
    creds = resolve_okx_creds(store)
    last_err: Exception | None = None
    headers = {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; Q-Stock/1.0)",
    }
    if creds and creds.get("apiKey"):
        headers["OK-ACCESS-KEY"] = str(creds["apiKey"])

    for base in _bases():
        url = f"{base}{path}?{qs}"
        try:
            async with httpx.AsyncClient(trust_env=False, timeout=20.0) as client:
                res = await client.get(url, headers=headers)
            if not res.is_success:
                body = (res.text or "")[:120]
                raise ProviderError(
                    f"OKX HTTP {res.status_code}{f': {body}' if body else ''}"
                )
            json = res.json()
            code = json.get("code")
            if code is not None and str(code) != "0":
                raise ProviderError(f"OKX {code}: {json.get('msg') or 'request failed'}")
            if "data" not in json:
                raise ProviderError("OKX empty response")
            return json["data"]
        except ProviderError as exc:
            last_err = exc
        except Exception as exc:  # noqa: BLE001
            last_err = exc if isinstance(exc, Exception) else RuntimeError(str(exc))
    raise last_err or ProviderError("OKX request failed")


async def _fetch_candles(
    symbol: str,
    bar: str,
    from_sec: int,
    to_sec: int,
    *,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    inst_id = to_inst_id(symbol)
    out: list[dict[str, Any]] = []
    after: str | None = None

    for _page in range(8):
        if len(out) >= 2000:
            break
        query: dict[str, str | int] = {"instId": inst_id, "bar": bar, "limit": 100}
        if after:
            query["after"] = after
        chunk = await _okx_fetch("/api/v5/market/candles", query, store=store)
        if not isinstance(chunk, list) or not chunk:
            break
        for row in chunk:
            try:
                t = int(float(row[0]) // 1000)
            except (TypeError, ValueError, IndexError):
                continue
            if t < from_sec or t > to_sec:
                continue
            out.append(
                {
                    "time": t,
                    "open": float(row[1]),
                    "high": float(row[2]),
                    "low": float(row[3]),
                    "close": float(row[4]),
                    "volume": float(row[5]) if len(row) > 5 else 0.0,
                }
            )
        try:
            oldest = float(chunk[-1][0])
        except (TypeError, ValueError, IndexError):
            break
        if oldest / 1000 < from_sec:
            break
        next_after = str(int(oldest)) if oldest == int(oldest) else str(oldest)
        if next_after == after:
            break
        after = next_after
        if len(chunk) < 100:
            break

    if len(out) < 30:
        try:
            hist = await _okx_fetch(
                "/api/v5/market/history-candles",
                {
                    "instId": inst_id,
                    "bar": bar,
                    "limit": 100,
                    "after": str(to_sec * 1000),
                },
                store=store,
            )
            for row in hist or []:
                try:
                    t = int(float(row[0]) // 1000)
                except (TypeError, ValueError, IndexError):
                    continue
                if t < from_sec or t > to_sec:
                    continue
                out.append(
                    {
                        "time": t,
                        "open": float(row[1]),
                        "high": float(row[2]),
                        "low": float(row[3]),
                        "close": float(row[4]),
                        "volume": float(row[5]) if len(row) > 5 else 0.0,
                    }
                )
        except Exception:  # noqa: BLE001
            pass

    by_t: dict[int, dict[str, Any]] = {b["time"]: b for b in out}
    return sorted(by_t.values(), key=lambda b: b["time"])


async def okx_quote(
    symbol: str,
    *,
    store: dict[str, Any] | None = None,
) -> dict[str, Any]:
    normalized = normalize_symbol(symbol, "crypto")
    inst_id = to_inst_id(normalized)
    rows = await _okx_fetch(
        "/api/v5/market/ticker", {"instId": inst_id}, store=store
    )
    if not isinstance(rows, list) or not rows:
        raise ProviderError(f"OKX no ticker for {inst_id}")
    raw = rows[0]
    price = float(raw.get("last") or 0)
    if price <= 0:
        raise ProviderError(f"OKX no ticker for {inst_id}")
    open_ = float(raw.get("open24h") or raw.get("sodUtc0") or price)
    change = price - open_
    pct = (change / open_ * 100) if open_ > 0 else 0.0
    volume = float(raw.get("vol24h") or 0)
    turnover = float(raw.get("volCcy24h") or 0)
    bid = float(raw.get("bidPx") or 0)
    ask = float(raw.get("askPx") or 0)
    bid_size = float(raw.get("bidSz") or 0)
    ask_size = float(raw.get("askSz") or 0)
    ts_raw = raw.get("ts")
    try:
        as_of = int(float(ts_raw) // 1000) if ts_raw else int(time.time())
    except (TypeError, ValueError):
        as_of = int(time.time())

    out: dict[str, Any] = {
        "symbol": normalized,
        "assetType": "crypto",
        "price": price,
        "change": change,
        "percentChange": pct,
        "changePercent": pct,
        "high": float(raw.get("high24h") or price),
        "low": float(raw.get("low24h") or price),
        "open": open_,
        "previousClose": open_,
        "timestamp": as_of,
        "asOf": as_of,
        "source": "okx",
    }
    if volume > 0:
        out["volume"] = volume
    if turnover > 0:
        out["turnover"] = turnover
    if bid > 0:
        out["bid"] = bid
    if ask > 0:
        out["ask"] = ask
    if bid_size > 0:
        out["bidSize"] = bid_size
    if ask_size > 0:
        out["askSize"] = ask_size
    return out


async def okx_candles(
    symbol: str,
    *,
    interval: str,
    frm: int,
    to: int,
    store: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    normalized = normalize_symbol(symbol, "crypto")
    bar = _BAR_MAP.get(interval, "1D")
    bars = await _fetch_candles(normalized, bar, frm, to, store=store)
    if not bars and interval in {"T", "1", "5", "D"}:
        raise ProviderError(f"OKX returned no {bar} candles for {normalized}")
    return bars


async def okx_search(q: str) -> list[dict[str, Any]]:
    sym = normalize_symbol(q, "crypto")
    if not sym:
        return []
    return [
        {
            "symbol": sym,
            "name": f"{sym} / USDT (OKX)",
            "displaySymbol": sym,
            "description": f"{sym} / USDT (OKX)",
            "assetType": "crypto",
            "type": "Crypto",
            "exchange": "OKX",
        }
    ]
