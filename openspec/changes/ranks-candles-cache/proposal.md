# Proposal

## Why

小机上 `/markets` 热点榜与个股历史 K 线在 Redis 短 TTL 未命中时仍走 Futu/券商多路或并发惊群，体感卡顿、易空板。SEO/Worker 已示范「预写盘」；榜单与默认 K 线窗口应同样把重活移出请求路径。

## What Changes

- **Worker 预计算** equity 榜（stock/hk/cn 的 hot/gainers/losers 聚合）写入 Redis 成品键；`resolve_ranks` 优先读成品，失败/过期可用 stale，再才打 Futu。
- **K 线**：同键并发 **singleflight**；默认窗口用粗粒度缓存键（减少 frm/to 碎片），保留短 TTL。
- 请求路径保持软失败（空板/降级），不因预计算失败拖垮页面。
- 可选：前端榜刷新间隔与 Redis TTL 对齐（避免无意义 30s 连打）。
- **非目标**：换行情源、改榜 UI、日线全历史落库、Kafka。

## Capabilities

### New Capabilities

- `market-board-cache`: 热点/涨跌榜的预计算与 stale 读路径。
- `candle-fetch-coalesce`: K 线请求合并与默认窗口缓存策略。

### Modified Capabilities

- （无已归档主规格直接覆盖；以新建为准。）

## Impact

- `backend/app/services/market/{content,futu_rank,facade}.py`、`worker/` 新 tick、Redis 键约定。
- 前端 `use-market` 刷新间隔（小改）。
- 小机：Worker 略增 CPU；请求路径外部调用显著下降。
