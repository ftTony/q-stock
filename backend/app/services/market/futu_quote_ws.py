"""Futu cloud Quote WebSocket client (auth + diff subscribe + reconnect)."""

from __future__ import annotations

import asyncio
import json
import logging
import os
from collections.abc import Awaitable, Callable
from typing import Any

from app.services.market.futu_http import build_quote_ws_auth_data, futu_configured

log = logging.getLogger(__name__)

FUTU_QUOTE_WS_URL = (
    os.environ.get("FUTU_QUOTE_WS_URL", "").strip()
    or "wss://webapi-quote.futunn.com/ws"
)
_REFRESH_SEC = 5 * 60
_AUTH_TIMEOUT = 12.0
_BACKOFF_MIN = 1.0
_BACKOFF_MAX = 30.0

OnFrame = Callable[[dict[str, Any]], Awaitable[None] | None]
OnLive = Callable[[bool], Awaitable[None] | None]


class FutuQuoteWsClient:
    """Single upstream connection shared by the Worker quote hub."""

    def __init__(self) -> None:
        self._ws: Any = None
        self._task: asyncio.Task[None] | None = None
        self._refresh_task: asyncio.Task[None] | None = None
        self._stop = asyncio.Event()
        self._live = False
        self._authed = asyncio.Event()
        self._desired_quote: set[str] = set()
        self._desired_book: set[str] = set()
        self._desired_ticker: set[str] = set()
        self._active_quote: set[str] = set()
        self._active_book: set[str] = set()
        self._active_ticker: set[str] = set()
        self._on_frame: OnFrame | None = None
        self._on_live: OnLive | None = None
        self._send_lock = asyncio.Lock()
        self._req_n = 0

    @property
    def live(self) -> bool:
        return self._live

    def set_handlers(
        self,
        *,
        on_frame: OnFrame | None = None,
        on_live: OnLive | None = None,
    ) -> None:
        self._on_frame = on_frame
        self._on_live = on_live

    async def start(self) -> None:
        if self._task is not None:
            return
        if not futu_configured(None):
            log.info("[futu-quote-ws] skip start: futu not configured")
            return
        self._stop.clear()
        self._task = asyncio.create_task(self._run_loop(), name="futu-quote-ws")

    async def stop(self) -> None:
        self._stop.set()
        await self._close_ws()
        for t in (self._refresh_task, self._task):
            if t is not None:
                t.cancel()
                try:
                    await t
                except asyncio.CancelledError:
                    pass
        self._refresh_task = None
        self._task = None
        await self._set_live(False)

    async def set_desired(
        self,
        *,
        quote: set[str] | None = None,
        order_book: set[str] | None = None,
        ticker: set[str] | None = None,
    ) -> None:
        if quote is not None:
            self._desired_quote = set(quote)
        if order_book is not None:
            self._desired_book = set(order_book)
        if ticker is not None:
            self._desired_ticker = set(ticker)
        if self._live and self._ws is not None:
            await self._sync_subscriptions()

    async def _set_live(self, live: bool) -> None:
        if self._live == live:
            return
        self._live = live
        if not live:
            self._authed.clear()
            self._active_quote.clear()
            self._active_book.clear()
            self._active_ticker.clear()
        cb = self._on_live
        if cb is not None:
            try:
                res = cb(live)
                if asyncio.iscoroutine(res):
                    await res
            except Exception as exc:  # noqa: BLE001
                log.debug("[futu-quote-ws] on_live error: %s", exc)

    async def _run_loop(self) -> None:
        backoff = _BACKOFF_MIN
        while not self._stop.is_set():
            try:
                await self._connect_session()
                backoff = _BACKOFF_MIN
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                log.warning("[futu-quote-ws] session ended: %s", exc)
            await self._set_live(False)
            await self._close_ws()
            if self._stop.is_set():
                break
            await asyncio.sleep(backoff)
            backoff = min(_BACKOFF_MAX, backoff * 1.7)

    async def _connect_session(self) -> None:
        try:
            from websockets.asyncio.client import connect
        except ImportError as exc:  # pragma: no cover
            raise RuntimeError("websockets package missing") from exc

        log.info("[futu-quote-ws] connecting %s", FUTU_QUOTE_WS_URL)
        async with connect(
            FUTU_QUOTE_WS_URL,
            open_timeout=12,
            ping_interval=20,
            ping_timeout=20,
            max_size=2 * 1024 * 1024,
        ) as ws:
            self._ws = ws
            await self._authenticate()
            await self._set_live(True)
            self._refresh_task = asyncio.create_task(
                self._refresh_loop(), name="futu-quote-ws-refresh"
            )
            try:
                await self._sync_subscriptions()
                async for raw in ws:
                    if self._stop.is_set():
                        break
                    await self._handle_raw(raw)
            finally:
                if self._refresh_task is not None:
                    self._refresh_task.cancel()
                    try:
                        await self._refresh_task
                    except asyncio.CancelledError:
                        pass
                    self._refresh_task = None
                self._ws = None

    async def _authenticate(self) -> None:
        data = await build_quote_ws_auth_data(store=None)
        self._req_n += 1
        req_id = f"auth-{self._req_n}"
        await self._send({"id": req_id, "action": "auth", "data": data})
        # Wait for session_id frame (auth success) or error.
        deadline = asyncio.get_running_loop().time() + _AUTH_TIMEOUT
        while asyncio.get_running_loop().time() < deadline:
            raw = await asyncio.wait_for(self._ws.recv(), timeout=_AUTH_TIMEOUT)
            msg = self._decode(raw)
            if msg is None:
                continue
            if msg.get("session_id"):
                self._authed.set()
                log.info("[futu-quote-ws] authenticated session=%s", msg.get("session_id"))
                return
            if msg.get("ret_code") not in (None, 0) or msg.get("error"):
                raise RuntimeError(
                    f"Futu WS auth failed: {msg.get('ret_msg') or msg.get('error') or msg}"
                )
            # Unexpected push before auth ack — ignore.
        raise TimeoutError("Futu WS auth timeout")

    async def _refresh_loop(self) -> None:
        while not self._stop.is_set():
            await asyncio.sleep(_REFRESH_SEC)
            if not self._live or self._ws is None:
                continue
            try:
                data = await build_quote_ws_auth_data(store=None)
                self._req_n += 1
                await self._send(
                    {"id": f"refresh-{self._req_n}", "action": "refresh", "data": data}
                )
            except Exception as exc:  # noqa: BLE001
                log.warning("[futu-quote-ws] refresh failed: %s", exc)
                await self._close_ws()
                return

    async def _sync_subscriptions(self) -> None:
        if not self._live or self._ws is None:
            return
        await self._apply_diff(
            "unsubscribe",
            quote=self._active_quote - self._desired_quote,
            order_book=self._active_book - self._desired_book,
            ticker=self._active_ticker - self._desired_ticker,
        )
        await self._apply_diff(
            "subscribe",
            quote=self._desired_quote - self._active_quote,
            order_book=self._desired_book - self._active_book,
            ticker=self._desired_ticker - self._active_ticker,
        )

    async def _apply_diff(
        self,
        action: str,
        *,
        quote: set[str],
        order_book: set[str],
        ticker: set[str],
    ) -> None:
        if not quote and not order_book and not ticker:
            return
        self._req_n += 1
        body: dict[str, Any] = {"id": f"{action}-{self._req_n}", "action": action}
        if quote:
            body["quote"] = sorted(quote)
        if order_book:
            body["order_book"] = sorted(order_book)
        if ticker:
            body["ticker"] = sorted(ticker)
        await self._send(body)
        if action == "subscribe":
            self._active_quote |= quote
            self._active_book |= order_book
            self._active_ticker |= ticker
        else:
            self._active_quote -= quote
            self._active_book -= order_book
            self._active_ticker -= ticker

    async def _handle_raw(self, raw: str | bytes) -> None:
        msg = self._decode(raw)
        if msg is None:
            return
        # Sub ack / errors
        if msg.get("action") in {"subscribe", "unsubscribe"} or "ret_code" in msg:
            if msg.get("ret_code") not in (None, 0):
                log.warning(
                    "[futu-quote-ws] ctrl %s: %s",
                    msg.get("action") or "resp",
                    msg.get("ret_msg") or msg,
                )
            return
        if msg.get("session_id") and not msg.get("type"):
            return
        typ = msg.get("type")
        if not typ:
            return
        cb = self._on_frame
        if cb is None:
            return
        try:
            res = cb(msg)
            if asyncio.iscoroutine(res):
                await res
        except Exception as exc:  # noqa: BLE001
            log.warning("[futu-quote-ws] frame handler: %s", exc)

    @staticmethod
    def _decode(raw: str | bytes) -> dict[str, Any] | None:
        try:
            if isinstance(raw, bytes):
                raw = raw.decode("utf-8", errors="replace")
            data = json.loads(raw)
            return data if isinstance(data, dict) else None
        except (json.JSONDecodeError, TypeError):
            return None

    async def _send(self, msg: dict[str, Any]) -> None:
        ws = self._ws
        if ws is None:
            return
        async with self._send_lock:
            await ws.send(json.dumps(msg, separators=(",", ":")))

    async def _close_ws(self) -> None:
        ws = self._ws
        self._ws = None
        if ws is None:
            return
        try:
            await ws.close()
        except Exception:  # noqa: BLE001
            pass


_client: FutuQuoteWsClient | None = None


def get_futu_quote_ws() -> FutuQuoteWsClient:
    global _client
    if _client is None:
        _client = FutuQuoteWsClient()
    return _client
