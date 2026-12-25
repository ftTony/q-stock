# Proposal

## Why

本地 quote-ws 对上游仍是 REST 轮询（约 `QUOTE_POLL_MS`），页面虽有浏览器 WS，体感仍是「一顿一顿」。需要把上游改为富途云 Quote WebSocket 真推，使可见标的报价、顶栏指数、盘口/分笔在权限允许时亚秒级更新。

## What Changes

- Worker 连接 `wss://webapi-quote.futunn.com/ws`，用现有 Futu appkey/bearer 鉴权。
- 浏览器订阅 `symbol` / `indices` / `depth` / `trades` 时，Hub 差量订上游 `quote` / `order_book` / `ticker`。
- 上游推送映射为现有协议 `op: quote|indices|depth|trades`；`hello.push` 仅上游可用时为 true。
- 上游断开或未配置时软降级回 REST 轮询（报价）；盘口继续走前端 REST fallback。
- **非目标**：长桥真推、K 线 WS、全市场订阅、加密货币推送。

## Capabilities

### New Capabilities

- `futu-quote-push`: 富途 Quote WS 鉴权、订阅差量、重连与消息映射。

### Modified Capabilities

- （无已归档主规格直接覆盖。）

## Impact

- `backend/app/services/market/futu_quote_ws.py`（新）、`futu_http.py`（WS 鉴权辅助）、`worker/quote_ws.py`。
- 文档：architecture / market-trading-tech。
- 小机：订阅有界；失败软降级。
