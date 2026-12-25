"""Quote WebSocket hub — Futu Quote WS push + REST poll fallback."""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any

from app.core.settings import get_settings
from app.services.market.facade import get_quote
from app.services.market.futu_quote_ws import get_futu_quote_ws
from app.services.market.quote_ws_map import (
    index_defs_by_futu_code,
    map_index_quote,
    map_order_book_frame,
    map_quote_frame,
    map_ticker_frame,
    to_futu_push_code,
)
from app.services.market import rail_snapshot_cache as rail_snap
from app.services.market.symbols import CN_INDICES, HK_INDICES, US_INDICES

log = logging.getLogger(__name__)

try:
    from websockets.asyncio.server import serve
except ImportError:  # pragma: no cover
    serve = None  # type: ignore[assignment]


def _channel_key(ch: dict[str, Any]) -> str | None:
    kind = ch.get("type")
    if kind == "indices":
        return "indices"
    if kind in ("symbol", "depth", "trades"):
        asset = ch.get("assetType") or "stock"
        symbol = str(ch.get("symbol") or "").strip().upper()
        if not symbol:
            return None
        return f"{kind}:{asset}:{symbol}"
    return None


def _parse_key(key: str) -> tuple[str, str, str] | None:
    if key == "indices":
        return "indices", "", ""
    parts = key.split(":", 2)
    if len(parts) != 3:
        return None
    return parts[0], parts[1], parts[2]


class QuoteHub:
    def __init__(self) -> None:
        self._clients: dict[Any, set[str]] = {}
        self._channel_subs: dict[str, set[Any]] = {}
        self._lock = asyncio.Lock()
        self._poll_task: asyncio.Task[None] | None = None
        self._upstream_live = False
        self._index_last: dict[str, dict[str, Any]] = {}
        self._index_defs = index_defs_by_futu_code()
        self._futu = get_futu_quote_ws()

    async def start(self) -> None:
        self._futu.set_handlers(on_frame=self._on_futu_frame, on_live=self._on_live)
        await self._futu.start()
        if self._poll_task is None:
            self._poll_task = asyncio.create_task(self._poll_loop(), name="quote-ws-poll")

    async def _on_live(self, live: bool) -> None:
        self._upstream_live = live
        log.info("[quote-ws] futu upstream live=%s", live)
        async with self._lock:
            clients = list(self._clients.keys())
        for ws in clients:
            await self._send(ws, {"op": "hello", "push": bool(live)})
        if live:
            await self._resync_upstream()

    async def attach(self, ws: Any) -> None:
        path = ""
        req = getattr(ws, "request", None)
        if req is not None:
            path = getattr(req, "path", "") or ""
        if path.rstrip("/") not in ("/ws/quotes", ""):
            await ws.close(1008, "expected /ws/quotes")
            return

        async with self._lock:
            self._clients[ws] = set()
        await self._send(ws, {"op": "hello", "push": bool(self._upstream_live)})
        try:
            async for raw in ws:
                await self._on_message(ws, raw)
        finally:
            await self._detach(ws)

    async def _detach(self, ws: Any) -> None:
        async with self._lock:
            channels = self._clients.pop(ws, set())
            for key in channels:
                subs = self._channel_subs.get(key)
                if subs:
                    subs.discard(ws)
                    if not subs:
                        self._channel_subs.pop(key, None)
        await self._resync_upstream()

    async def _on_message(self, ws: Any, raw: str | bytes) -> None:
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError:
            await self._send(ws, {"op": "error", "message": "invalid json"})
            return
        op = msg.get("op")
        if op == "ping":
            await self._send(ws, {"op": "pong"})
            return
        if op in ("subscribe", "unsubscribe"):
            channels = msg.get("channels") or []
            if not isinstance(channels, list):
                return
            if op == "subscribe":
                await self._subscribe(ws, channels)
            else:
                await self._unsubscribe(ws, channels)
            await self._resync_upstream()

    async def _subscribe(self, ws: Any, channels: list[dict[str, Any]]) -> None:
        settings = get_settings()
        max_subs = max(1, int(settings.quote_ws_max_subscriptions or 40))
        async with self._lock:
            current = self._clients.get(ws)
            if current is None:
                return
            for ch in channels:
                if len(current) >= max_subs:
                    await self._send(ws, {"op": "error", "message": "subscription limit"})
                    break
                key = _channel_key(ch)
                if not key:
                    continue
                current.add(key)
                self._channel_subs.setdefault(key, set()).add(ws)

    async def _unsubscribe(self, ws: Any, channels: list[dict[str, Any]]) -> None:
        async with self._lock:
            current = self._clients.get(ws)
            if current is None:
                return
            for ch in channels:
                key = _channel_key(ch)
                if not key:
                    continue
                current.discard(key)
                subs = self._channel_subs.get(key)
                if subs:
                    subs.discard(ws)
                    if not subs:
                        self._channel_subs.pop(key, None)

    async def _resync_upstream(self) -> None:
        quote: set[str] = set()
        book: set[str] = set()
        ticker: set[str] = set()
        async with self._lock:
            keys = list(self._channel_subs.keys())
        for key in keys:
            parsed = _parse_key(key)
            if not parsed:
                continue
            kind, asset, symbol = parsed
            if kind == "indices":
                for row in (*US_INDICES, *HK_INDICES, *CN_INDICES):
                    code = to_futu_push_code(str(row["symbol"]), str(row["assetType"]))
                    if code:
                        quote.add(code)
                continue
            code = to_futu_push_code(symbol, asset)
            if not code:
                continue
            if kind == "symbol":
                quote.add(code)
            elif kind == "depth":
                book.add(code)
                quote.add(code)
            elif kind == "trades":
                ticker.add(code)
                quote.add(code)
        # Soft cap upstream codes (1GB host).
        max_codes = max(1, int(get_settings().quote_ws_max_subscriptions or 40))
        if len(quote) > max_codes:
            quote = set(sorted(quote)[:max_codes])
        if len(book) > max_codes:
            book = set(sorted(book)[:max_codes])
        if len(ticker) > max_codes:
            ticker = set(sorted(ticker)[:max_codes])
        await self._futu.set_desired(quote=quote, order_book=book, ticker=ticker)

    async def _on_futu_frame(self, msg: dict[str, Any]) -> None:
        typ = str(msg.get("type") or "").upper()
        symbol_code = str(msg.get("symbol") or "")
        data = msg.get("data") if isinstance(msg.get("data"), dict) else {}
        if typ == "QUOTE":
            quote = map_quote_frame(symbol_code, data)
            if not quote:
                return
            await self._broadcast_quote(quote)
            await self._maybe_broadcast_index(symbol_code, quote)
            return
        if typ == "ORDER_BOOK":
            mapped = map_order_book_frame(symbol_code, data)
            if not mapped:
                return
            key = f"depth:{mapped['assetType']}:{str(mapped['symbol']).upper()}"
            book = mapped["book"]
            try:
                await rail_snap.write_depth_snapshot(
                    str(mapped["assetType"]),
                    str(mapped["symbol"]),
                    book if isinstance(book, dict) else {},
                    source="futu",
                )
            except Exception as exc:  # noqa: BLE001
                log.debug("[quote-ws] depth snapshot: %s", exc)
            await self._broadcast(
                key,
                {
                    "op": "depth",
                    "assetType": mapped["assetType"],
                    "symbol": mapped["symbol"],
                    "book": mapped["book"],
                },
            )
            return
        if typ == "TICKER":
            mapped = map_ticker_frame(symbol_code, data)
            if not mapped:
                return
            key = f"trades:{mapped['assetType']}:{str(mapped['symbol']).upper()}"
            trades = mapped.get("trades") if isinstance(mapped.get("trades"), list) else []
            try:
                await rail_snap.write_trades_snapshot(
                    str(mapped["assetType"]),
                    str(mapped["symbol"]),
                    trades,
                    source="futu",
                )
            except Exception as exc:  # noqa: BLE001
                log.debug("[quote-ws] trades snapshot: %s", exc)
            await self._broadcast(
                key,
                {
                    "op": "trades",
                    "assetType": mapped["assetType"],
                    "symbol": mapped["symbol"],
                    "trades": mapped["trades"],
                    "mode": mapped["mode"],
                },
            )

    async def _broadcast_quote(self, quote: dict[str, Any]) -> None:
        asset = str(quote.get("assetType") or "stock")
        symbol = str(quote.get("symbol") or "").upper()
        key = f"symbol:{asset}:{symbol}"
        await self._broadcast(key, {"op": "quote", "quote": quote})

    async def _maybe_broadcast_index(self, futu_code: str, quote: dict[str, Any]) -> None:
        defn = self._index_defs.get(futu_code)
        if not defn:
            return
        async with self._lock:
            if "indices" not in self._channel_subs:
                return
            targets = list(self._channel_subs.get("indices", ()))
        idx = map_index_quote(defn, quote)
        market = str(idx.get("assetType") or "stock")
        self._index_last[f"{market}:{idx.get('id')}"] = idx
        # Emit single-market indices update with latest known rows for that market.
        rows = [
            v
            for k, v in self._index_last.items()
            if k.startswith(f"{market}:")
        ]
        if not rows:
            rows = [idx]
        payload = {"op": "indices", "assetType": market, "indices": rows}
        for ws in targets:
            await self._send(ws, payload)

    async def _broadcast(self, key: str, msg: dict[str, Any]) -> None:
        async with self._lock:
            targets = list(self._channel_subs.get(key, ()))
        for ws in targets:
            await self._send(ws, msg)

    async def _poll_loop(self) -> None:
        settings = get_settings()
        interval = max(1.0, (settings.quote_poll_ms or 4000) / 1000.0)
        while True:
            try:
                if not self._upstream_live:
                    await self._poll_once()
            except Exception as exc:  # noqa: BLE001
                log.error("[quote-ws] poll error: %s", exc)
            await asyncio.sleep(interval)

    async def _poll_once(self) -> None:
        async with self._lock:
            symbol_keys = [k for k in self._channel_subs if k.startswith("symbol:")]
        for key in symbol_keys:
            parsed = _parse_key(key)
            if not parsed or parsed[0] != "symbol":
                continue
            _, asset_type, symbol = parsed
            try:
                quote = await get_quote(symbol, asset_type, store=None)
            except Exception as exc:  # noqa: BLE001
                log.warning("[quote-ws] quote failed %s: %s", key, exc)
                continue
            async with self._lock:
                targets = list(self._channel_subs.get(key, ()))
            for ws in targets:
                await self._send(ws, {"op": "quote", "quote": quote})

    @staticmethod
    async def _send(ws: Any, msg: dict[str, Any]) -> None:
        try:
            await ws.send(json.dumps(msg, default=str))
        except Exception:  # noqa: BLE001
            pass


_hub = QuoteHub()


async def run_quote_ws_server() -> None:
    settings = get_settings()
    if not settings.quote_ws_enabled:
        log.info("[quote-ws] disabled (QUOTE_WS_ENABLED=false)")
        await asyncio.Future()
        return
    if serve is None:
        log.error("[quote-ws] websockets package missing — idle")
        await asyncio.Future()
        return

    port = int(settings.quote_ws_port or 3001)
    await _hub.start()

    async def handler(ws: Any) -> None:
        await _hub.attach(ws)

    log.info("[quote-ws] listening ws://0.0.0.0:%s/ws/quotes", port)
    async with serve(handler, "0.0.0.0", port):
        await asyncio.Future()
