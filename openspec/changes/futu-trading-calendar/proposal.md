# Proposal

## Why

开闭市 UI、报价轮询、图表 live 样式目前只靠「星期几 + 本地钟点」，圣诞节等假日工作日会误判为开市。富途已提供 `GET /api/v1.0/quote/trading-days`（含全天休市过滤与半日市 `MORNING`/`AFTERNOON`/`trade_second`），应用来纠正交易日判断。

## What Changes

- 接入富途交易日历（US / HK / SH），有界缓存 + 后台预热，不在每次请求路径打风暴。
- `getVenueSessionStatus` / `isAssetSessionOpen` 等在日历命中时返回真正的 `holiday` / `early_close`；日历未就绪或拉取失败时回退现有星期+钟点（软失败）。
- Worker/启动路径定期刷新当年（及邻近窗口）日历，避免 1GB 机上请求时全量拉取。
- 更新相关单测：假日中午应为 closed/holiday，而非 open。

## Capabilities

### New Capabilities

- `market-trading-calendar`: 交易所交易日/半日市数据获取、缓存，以及开闭市状态对日历的消费规则。

### Modified Capabilities

- （无既有主规格）

## Impact

- `src/lib/market/session.ts` 及调用方（底栏状态、quote poll、图表 liveSession）
- 新模块：Futu trading-days 客户端 + 内存/磁盘有界缓存
- Worker `price-alerts` 或等价 cron 预热
- 不改 K 线历史补洞逻辑（仍依赖券商返回的空日）；本变更专注开闭市语义
