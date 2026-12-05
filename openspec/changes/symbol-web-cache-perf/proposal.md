# Proposal

## Why

个股页已有 K 线与公司/财报/公司事件本机缓存，但新闻/公告与期权链回访仍冷加载；首屏一次性灌入大量 i18n 命名空间；报价 tick 仍可能牵连过宽子树。生产机约 1GB RAM，Web 桌面端需要「先本地、后静默刷新」与更薄的首屏 hydrate。

## What Changes

- **News/Press IDB**：与 fundamentals 同模式 hydrate + 静默 revalidate；TTL 有界。
- **Options meta/chain IDB**：RQ `initialData` + IDB；cache key 不含 live spot。
- **ScopedMessages 裁剪**：壳层只留首屏必需 namespaces；AI / 交易 / settings 等嵌套按需加载。
- **Quote tick 隔离加深**：收紧 feed 订阅边界，tabs/chart 少跟价重渲。

非目标：H5 IA/入口、计划空态文案、Drawer 焦点陷阱、comments 缓存、期权 API 服务端 `force-dynamic` 改造、React Compiler。

## Capabilities

### New Capabilities

- `symbol-client-json-cache`: 个股页 JSON 本机缓存（news/press/options 扩展）
- `symbol-page-load-trim`: 个股页首屏 messages 裁剪与报价 tick 隔离

### Modified Capabilities

- （无；`openspec/specs/` 尚无相关主规格）

## Impact

- 前端：`symbol-json-cache`、`use-symbol-tab-data`、`use-market-options`、symbol `page.tsx`、AI/交易/settings 入口、quote islands
- 文档：`docs/symbol-page-performance.md` §7
- 小机：缓存有界（现有 MAX_ENTRIES）；无请求路径全表扫描
- 文件行数：保持 `<500`；必要时拆 sibling
