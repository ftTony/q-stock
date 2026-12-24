# Design

## Context

- 仓库已分 `frontend/`（Next）与 `backend/`（FastAPI + uv）。
- 客户端经 `toV1Path` + Next rewrite 把主路径打到 `/api/v1`；部分 Next `route.ts` 已是死代码。
- Python 已有：`trade_notifies`、`indices/constituents`、trading 主路径、strategies CRUD/replay/mining、billing entitlements+redeem。
- （波次 5 后）Next 仅握：Auth.js `[...nextauth]` 410 壳、MCP Streamable HTTP；其余业务 API 在 FastAPI。

## Goals / Non-Goals

**Goals**

- 按波次 1→5 把剩余业务 API 收到 FastAPI，Next 白名单最小化。
- 路径与响应形状对前端尽量兼容（少改调用方）。
- 遵守 1GB 小机：AI 限并发；Webhook 快速返回；预计算优先。

**Non-Goals**

- 微服务拆分、Kafka、Alembic 替换 Prisma。
- 迁 Auth.js 会话壳（默认保留 `[...nextauth]`）。
- 改产品文案或 UI。

## Decisions

1. **波次顺序固定**：清债 → 策略尾巴 → AI → Stripe/OAuth/Push → 边缘。每波次可独立合并；前一波次不阻塞文档，但实现按序。
2. **路由归属真相**：`frontend/src/lib/api/client.ts` 的 `toV1` / Next-only 列表 + `next.config.ts` rewrite 与 FastAPI 路由表三者必须一致；迁完即删 Next 文件。
3. **流式 AI**：FastAPI `StreamingResponse`（SSE 或 NDJSON，对齐现 Next）；进程内信号量限制并发（默认 1–2）；超时失败软降级。
4. **Stripe webhook**：Python 验签；`events` 幂等落库；公开 URL 经 `API_INTERNAL` 或同源 rewrite `/api/billing/webhook` → v1。
5. **券商 OAuth**：start/callback 迁到 Python；redirect URI 环境变量指向新回调；设置页链接改路径或经 rewrite。
6. **Auth.js**：波次 5 明确「保留」`[...nextauth]`（410 壳）；不作为本变更删除目标。MCP HTTP 同留 Next；`admin/learn` 迁 FastAPI。白名单见 `docs/next-api-allowlist.md`。
7. **trading 缺口**：若 Next 仍有而 Python 无的 `equity-calendar` / `fx` / `repay`，归入波次 1 补齐 FastAPI 后再删 Next（清债包含「功能对齐」）。

## Risks

| 风险 | 缓解 |
|---|---|
| AI 流式占满 1 核 | 信号量 + 超时；队列拒绝 429 |
| Webhook 签名/幂等错误 | 对拍 Stripe CLI；单测验签 |
| OAuth redirect 注册滞后 | 文档列出需改的 redirect；双路径过渡期 |
| 删错仍在用的 Next 路由 | 波次 1 先 grep 调用方 + e2e 冒烟清单 |

## Migration plan (ops)

每波次：实现 Python → 加 rewrite/`toV1` → 切流量 → 删 Next → pytest + 前端相关 vitest/typecheck。
