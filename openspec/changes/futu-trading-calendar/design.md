# Design

## Context

See proposal.md — Why。`getVenueSessionStatus` / `isAssetSessionOpen` 现为同步纯函数（星期+钟点）。富途云端 OpenAPI：`GET /api/v1.0/quote/trading-days?market=&start=&end=`，返回已过滤周末/全天休市的交易日，含 `trade_date_type`（WHOLE|MORNING|AFTERNOON）与 `trade_second`。生产机 1GB，不可在每次 UI tick 打 Futu。

## Goals / Non-Goals

**Goals:**

- 日历命中时正确标记假日休市与半日市提前收市。
- 同步 API 表面保持不变（调用方无需全部 async）。
- 软失败：无凭证 / 超时 / 未预热 → 行为与今日相同（星期+钟点）。
- 有界缓存；预热走 Worker/启动，不占请求热路径。

**Non-Goals:**

- 不按日历插入 K 线空白格（分类轴不变）。
- 不接 Longbridge 日历；本变更仅 Futu（平台或用户凭证均可）。
- 不建模临时盘中熔断 / 天气休市以外富途未返回的日子。
- 不改加密货币（始终开市）。

## Decisions

### 1. 同步读 + 异步填（内存日历表）

- 模块级 `Map<market, Map<ymd, TradeDayInfo>>`，TTL 按「日历日」刷新。
- `getVenueSessionStatus` 先读表：当日不在表且表已覆盖该日 → `closed/holiday`；在表且 `MORNING` 且已过上午时段 → `early_close` 或按钟点判闭市；表未覆盖 → 旧逻辑。
- 备选（否决）：全面 async session —— 改动面过大。

### 2. 市场映射

| AssetType | Futu market |
|-----------|-------------|
| stock     | US          |
| hk        | HK          |
| cn        | SH（与 SZ 交易日一致，取 SH） |

### 3. 预热与缓存

- `ensureTradingCalendarWarm(markets, fromYmd, toYmd)`：缺窗才请求；`cachedFetch` TTL ≥ 6h，键 `futu:trading-days:v1:{market}:{from}:{to}`。
- Worker tick（现有 `price-alerts` 间隔）每日至少预热 US/HK/SH 当年 −7d…+120d（或到年末）。
- Next 服务首次调用 session 时若冷，触发 **非阻塞** warm（不 await 在 UI 路径）。

### 4. 半日市

- `MORNING`：港股/A 股仅上午连续时段为 open；午后 → `early_close`（`closeMinutes` = 上午收盘分钟）。
- `AFTERNOON`：仅下午 open。
- `WHOLE` + 缩短 `trade_second`：美股常见仍标 WHOLE；若 `trade_second` 明显短于常规全日秒数且当前已过推算收盘，返回 `early_close`。常规全日秒数：US≈23400（6.5h）、HK≈19800、CN≈14400 —— 用阈值阈值，偏差大时以 `trade_second` 从开盘推算收盘分钟。

### 5. 凭证

- 走现有 `futuRequest` / `resolveFutuCreds`（platform 或 user）。无 Futu 配置则永不打接口，保持旧行为。

## Risks / Trade-offs

- 冷启动窗口仍可能误判开市数分钟 → 可接受；Worker 预热缩小窗口。
- SH≠SZ 极端差异极罕见 → 接受。
- 富途限频 → 大窗一次拉取 + 长 TTL。

## Migration Plan

- 无 DB schema 变更。
- 部署后依赖 Worker/首次 warm；可观察底栏假日文案。

## Open Questions

- 无（默认：软失败 + Worker 预热）。
