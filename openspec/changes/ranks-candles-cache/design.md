# Design

## Context

See `proposal.md`。`futu_rank` 已有 per-board Redis 60s；`resolve_ranks` 仍在请求路径 `wait_for(get_futu_rank_boards, 4s)`。`get_candles` 键含精确 `frm:to`，无 singleflight。

## Goals / Non-Goals

**Goals:**

- 榜：Worker 写「整包 boards」成品；请求优先读；可 stale。
- K 线：进程内 singleflight + 默认窗口粗键（v3 键前缀）。
- 小机：请求路径少打外部；Worker 周期可控（如 45–60s）。

**Non-Goals:**

- 全市场 K 线落 PG；改前端图表协议；crypto 榜预计算（可二期）。

## Decisions

### 1. 榜成品键

- 键：`mkt:ranks:board:v1:{asset}:{hot_n}:{n}` → JSON `{ boards, source, degraded, ts }`。
- Worker：`tick_ranks` 每 poll（或每 N tick）刷 stock/hk/cn；复用 `get_futu_rank_boards`；失败保留旧键（写 soft TTL / 旁路 `stale` 键）。
- `resolve_ranks`：先 `cache_get` 成品；命中且 age &lt; soft 上限直接返回；否则刷新，失败则返回 stale。

### 2. Stale 策略

- Fresh TTL ~60–90s；stale 可读至 ~5–15min（环境变量可调）。
- 响应可带 `degraded: true` 或 `source: "cache-stale"`（保持 boards 形状）。

### 3. Candle singleflight

- 模块级 `dict[key, asyncio.Future]`（或 `asyncio.Task`）；`try/finally` 清理。
- 仅 API 进程内有效（小机单 api 足够）；多副本二期再上 Redis lock。

### 4. 粗键

- 日线/周月：`frm`/`to` 按日对齐（UTC 或交易日）；分钟线按固定桶（如 1–5 分钟）。
- 键前缀升 `mkt:cndl:v3:...`；旧 v2 自然过期。

### 5. 前端

- `useMarketBoards` staleTime 提到与 TTL 同量级（如 60s），减少重复 `/ranks`。

## Risks / Trade-offs

- [榜数据最多延迟一个 Worker 周期] → 可接受；盘中热点本就非逐笔。
- [粗键可能多返回几根边界 bar] → 前端已裁剪/合并；契约仍 `bars`。
- [Worker 无 Futu 时预计算空] → 请求路径仍可 popular 回退。

## Migration Plan

1. 上线 Worker tick + 读路径双读（成品优先）。
2. 上线 candle v3 + singleflight。
3. 回滚：关 tick / 读路径忽略成品键。

## Open Questions

- 无。
