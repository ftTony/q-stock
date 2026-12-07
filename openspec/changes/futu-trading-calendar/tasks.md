# Tasks

## 1. Futu trading-days 客户端与缓存

- [x] 1.1 新增 `futu-trading-days.ts`：拉取 `GET /api/v1.0/quote/trading-days`，映射 US/HK/SH，`cachedFetch` 长 TTL + 版本化 cache key
- [x] 1.2 内存日历表 + `ensureTradingCalendarWarm`（缺窗才请求；无凭证则 no-op）
- [x] 1.3 单测：解析响应、半日类型、缓存边界（可 mock `futuRequest`）

## 2. Session 接入日历

- [x] 2.1 `session.ts`：在钟点逻辑前查询日历；假日 → `holiday`；MORNING/AFTERNOON/短 `trade_second` → `early_close` / 非 open
- [x] 2.2 `isAssetSessionOpen` / `getEquitySession` 与 status 一致
- [x] 2.3 更新 `market-session.test.ts`：圣诞中午美股应为 holiday/closed（注入内存日历）

## 3. 预热与软路径

- [x] 3.1 Worker tick 预热 US/HK/SH 滚动窗口
- [x] 3.2 首次 session 冷读时非阻塞触发 warm（不阻塞请求）
- [x] 3.3 手工/脚本验证：有 Futu 凭证时假日状态正确；无凭证时与改前一致
