# Proposal

## Why

主路径业务 API 已在 FastAPI（`backend/`），但 Next 仍残留约 39 个 `route.ts`：部分是已迁域的重复桩，部分是策略实验室尾巴、AI、Stripe、券商 OAuth、Push 等未迁能力。双栈增加维护成本与「到底打哪边」的歧义，也阻塞「唯一业务 API 在 Python」的 S1 退出标准。目录分离（`frontend/` + `backend/`）已完成，现在按推荐波次清掉剩余 BFF。

## What Changes

按 **波次 1→5** 推进（用户已确认顺序）：

1. **清债**：删除已由 FastAPI 承接的重复 Next 路由（如 `/api/trading/*` 桩）；将 `trade-notifies`、`indices/constituents` 等已有 Python 实现接到 `toV1` / rewrite，删除对应 Next 路由。
2. **策略实验室尾巴**：`basket` / `compare` / `param-grid` / `lab-reports` / `share` / replay `ai-review`·`share` → `backend`；更新 `isNextOnlyStrategyPath`。
3. **AI**：`/api/ai/*`（analyze / chat / chart-read / compare / scenario / quota / review / sessions）→ FastAPI；流式 SSE 在设计中约定并发上限（小机）。
4. **商业化与凭证**：Stripe `checkout` / `portal` / `webhook` / `events`；券商 OAuth（longbridge / futu）；web-push。
5. **边缘**：`admin/learn`、MCP HTTP；明确 **Auth.js `[...nextauth]`** 是否长期留在 Next 作 Web 登录壳（默认：保留，不迁）。

非目标（本变更不做）：

- 拆微服务 / Kafka（S3+）
- 重写前端产品行为或 UI
- 把 Prisma 迁出 `frontend/`（本阶段仍可由 Next SSR / Auth.js 读库；Python 继续 SQLAlchemy）

## Capabilities

### New Capabilities

- `api-surface-python`: 对外业务 HTTP 以 FastAPI `/api/v1` 为真相；Next 仅保留明确白名单（Auth.js 壳、必要时边缘代理）
- `ai-api-python`: AI 分析 / 对话 / 配额 / 复盘解读等由 Python 提供，契约与现 Next 路径兼容（含流式）
- `billing-stripe-python`: Stripe checkout / portal / webhook / events 由 Python 处理
- `broker-oauth-python`: 长桥 / 富途 OAuth start+callback 由 Python 处理
- `push-notify-python`: VAPID 公钥与订阅 CRUD 由 Python 处理

### Modified Capabilities

- （无）现有 `strategy-replay-shadow` 不因本变更改需求；策略实验室尾巴以新能力 `api-surface-python` 覆盖路由归属

## Impact

- **frontend**：删/瘦 `src/app/api/**`；`src/lib/api/client.ts` 的 `toV1` / Next-only 白名单；`next.config.ts` rewrite
- **backend**：新增/扩展 `app/api/v1/*`、services、依赖（Stripe SDK、web-push、AI 厂商客户端等）
- **运维**：环境变量仍在仓库根 `.env`；Webhook 回调 URL 需指向可达的 FastAPI（或经 Next rewrite 同源）
- **小机**：AI 流式与 Stripe webhook 必须限并发 / 快速 ack；禁止请求路径重计算
