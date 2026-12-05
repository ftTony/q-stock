# Design

## Context

- 已有 [`symbol-json-cache.ts`](../../../src/lib/symbol/symbol-json-cache.ts)（内存 + IndexedDB，MAX 96，TTL per kind）。
- 公司/财报在 `use-symbol-tab-data` hydrate；公司事件在 `use-corporate-events`。
- News/press 仅会话 ref；期权仅 RQ 短 stale。
- Symbol page `ScopedMessages` 一次加载 ~20 namespaces。
- Quote：`SymbolQuoteFeedHost` + `useLiveSymbolQuote`；文档仍记 Tabs 少吃 tick。

## Goals / Non-Goals

**Goals：** Web 回访先出缓存；首屏更少 messages；tick 重渲收在 quote 岛。

**Non-Goals：** H5、服务端 options TTL、comments IDB、新状态库。

## Decisions

1. **复用同一 IDB store**  
   扩展 `SYMBOL_JSON_TTL` + key helpers；不新开 DB。News ~45min，Press ~12h，Options meta ~1h，chain ~20min。

2. **News/Press 对齐 fundamentals revalidate**  
   Hydrate 置 loaded ref + `*RevalidateRef`；进 tab 或已在 tab 时静默 `loadTab`，有缓存不闪 loading。

3. **Options 对齐 company RQ 模式**  
   `peek` → `initialData`；`readJsonCache` → `setQueryData`；`queryFn` `writeJsonCache`。Key：`options-meta:` / `options-chain:` + assetType + symbol + expiry；**无 spot**。

4. **ScopedMessages 嵌套**  
   页级只留壳层；AI dock/tabs、交易 dock、settings 弹层各自包 `ScopedMessages`（服务端组件或传预裁剪 messages 的薄客户端包装）。若嵌套 Server Component 困难，用已有 `clientMessages` 在打开时由父级注入的轻量 provider 等价方案——优先嵌套现有 `ScopedMessages`。

5. **Tick 隔离**  
   审计漏订；优先把非展示路径改为 `symbol-quote-ref-sync` / 字段级 selector；不改 WS 协议。

## Risks / Trade-offs

- 嵌套 messages 漏 namespace → MISSING_MESSAGE：靠 `check:i18n` 与打开面板冒烟。
- 过期缓存闪一下旧新闻：可接受；TTL 短于公司简介。
- Options 链体积大：仍受 MAX_ENTRIES prune；单条过大时仅 cache meta + 当前 expiry。

## Migration

无迁移；旧 IDB 无这些 key 即 miss。
