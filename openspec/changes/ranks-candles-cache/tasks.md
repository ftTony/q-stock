# Tasks

## 1. Rank boards precompute

- [x] 1.1 定义成品 Redis 键与读写辅助（含 stale/age）；单测或轻量函数测覆盖 hit/miss
- [x] 1.2 实现 `worker` `tick_ranks`（stock/hk/cn 刷 `get_futu_rank_boards`）；挂入 `loop.tick_once`；失败不抛垮 loop
- [x] 1.3 改 `resolve_ranks`：优先成品 → stale → 现有 Futu/popular；契约字段兼容前端

## 2. Candles coalesce

- [x] 2.1 `get_candles` 增加同键 singleflight；并发 miss 只打一路上游（测或可观测日志）
- [x] 2.2 默认窗口粗键（v3）；保留 adjust/session/resolution；旧 v2 可自然失效
- [x] 2.3（可选）前端 `useMarketBoards` staleTime 对齐 ~60s

## 3. Verify

- [x] 3.1 `cd backend && uv run pytest` 相关新测 + 既有 market 冒烟
- [x] 3.2 对照两份 delta spec 验收；文档一句：榜由 Worker 预写

## Workflow follow-up

- 用户确认后 apply；完成后 archive + sync 主 specs。
