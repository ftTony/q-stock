# Tasks

## 1. 波次 1 — 清债（重复桩 + 已有 Python 接线）

- [x] 1.1 盘点 Next `trading/*` 与 FastAPI `/trading` 能力差（含 `equity-calendar` / `fx` / `repay`）；缺则在 `backend` 补齐并加 pytest；验证：对照表写进 PR 说明且 pytest 覆盖新端点
- [x] 1.2 将 `trade-notifies`、`indices/constituents` 纳入 `toV1` + `next.config` rewrite（若尚未）；验证：前端请求走 v1，删 Next 路由后冒烟通过
- [x] 1.3 删除已迁域的重复 Next `route.ts`（trading 桩等）；验证：`rg` 无残留路径且 `npm run typecheck`（frontend）通过
- [x] 1.4 更新 `docs/api.md` / architecture 一句「波次 1 完成」；验证：文档路径与现网一致

## 2. 波次 2 — 策略实验室尾巴

- [x] 2.1 FastAPI 实现 `strategies/basket`、`compare`、`param-grid`（契约对齐现 Next）；验证：pytest 金样或契约测试
- [x] 2.2 FastAPI 实现 `lab-reports`、`share`、replay `share` / `ai-review`；验证：pytest + 手测一条分享链
- [x] 2.3 更新 `isNextOnlyStrategyPath` / rewrite，删除对应 Next 路由；验证：frontend typecheck + 相关 vitest

## 3. 波次 3 — AI API

- [x] 3.1 设计并落地 FastAPI `/api/v1/ai` 路由骨架（quota / analyze / review 非流式优先）；验证：pytest + 前端改 `toV1` 后 quota 页可用
- [x] 3.2 迁移 chat / sessions / chart-read / compare / scenario；流式用 SSE/NDJSON + 进程内并发上限；验证：过载返回约定错误；小机冒烟不 OOM
- [x] 3.3 删除 Next `/api/ai/*`；验证：frontend 无残留 import；AI 主路径手测

## 4. 波次 4 — Stripe / 券商 OAuth / Push

- [x] 4.1 FastAPI Stripe checkout / portal / events + webhook 验签幂等；验证：Stripe CLI 或单测验签；重复 event 不双计
- [x] 4.2 FastAPI longbridge/futu OAuth start+callback；更新 redirect 文档与设置页链接；验证：沙箱或 mock 回调落库
- [x] 4.3 FastAPI push vapid + subscribe CRUD；Worker 仍可读同一表；验证：pytest + 设置页订阅开关
- [x] 4.4 删除 Next billing Stripe 四路由、oauth、push；验证：typecheck + 文档

## 5. 波次 5 — 边缘 + Auth.js 决策落地

- [x] 5.1 迁移或明确代理 `admin/learn`、`mcp` HTTP；验证：对应冒烟脚本或手工清单
- [x] 5.2 书面确认 Auth.js `[...nextauth]` 保留在 Next（本变更不删）；更新 allowlist 与 docs；验证：文档与 `api-surface-python` 白名单一致
- [x] 5.3 全量核对：Next `src/app/api` 仅剩 allowlist；`openspec` tasks 勾选；frontend typecheck + backend pytest；验证：清单 diff 为空（除白名单）

## Workflow follow-up

- 每波次可单独 PR；全部完成后 `/openspec-archive-change migrate-remaining-apis-to-python`
- 实现前优先 `/openspec-write-plan` 再 `/openspec-executing-plans`（或用户说「开始波次 1 / apply」）
