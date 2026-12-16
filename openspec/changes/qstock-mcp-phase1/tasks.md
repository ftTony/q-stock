# Tasks: qstock-mcp-phase1

## 1. Scaffold

- [x] 1.1 添加 `@modelcontextprotocol/sdk` 依赖与 `npm run mcp` / `mcp:smoke` 脚本
- [x] 1.2 实现 `src/mcp/envelope.ts`、`auth.ts`、`rate-limit.ts`（含单测）

## 2. Tools

- [x] 2.1 `get_chart_features` → `fetchCandleFeatures`
- [x] 2.2 `get_strategy_summary` → Prisma strategies（mine + templates，take 上限）
- [x] 2.3 `get_replay_summary` → 最近 replay 代价字段
- [x] 2.4 `get_paper_snapshot` → account + positions + 今日订单摘要
- [x] 2.5 `get_process_summary` → `buildProcessSummary`

## 3. Server + verify

- [x] 3.1 `src/mcp/server.ts` 注册 5 tools（stdio）
- [x] 3.2 `scripts/mcp-smoke.ts`：无 MCP 宿主时直接调 handlers 做烟测
- [x] 3.3 更新设计文档状态与 Cursor 接入/验证说明
