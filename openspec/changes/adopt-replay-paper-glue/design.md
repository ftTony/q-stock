# Design: adopt-replay-paper-glue

## Context

闭环能力已齐（采纳 API、积木、回放、shadow），段间默认值与点击摩擦大。方案 A 只做粘合，不做进度条/跳日。

## Goals / Non-goals

**Goals**

- 采纳跳转携带挖掘 symbol/assetType/区间 → 详情回放表单预填
- 落地一次草稿 toast
- 本页回放终态自动开结果抽屉
- 预填草稿恒带 `strategyId`；shadow 空态文案点明挂本策略标签

**Non-goals**

- 顶栏三步向导、未保存拦截、漏做锚点到 K 线
- 改挖掘 Worker / 采纳 API 契约（前端自带 config 即可）
- 新重请求或全表扫描

## Decisions

1. **上下文载体：URL query（优先）**  
   采纳后：`/strategies/{id}?fromMining=1&symbol=…&assetType=…&rangeFrom=YYYY-MM-DD&rangeTo=YYYY-MM-DD`  
   - 可分享/刷新仍在；长度可控  
   - `fromMining=1` 触发一次性 toast，读完后可用 `replace` 去掉该 flag，避免重复弹  
   - 备选 sessionStorage 仅当 query 过长；本期不需要

2. **预填时机**  
   `strategy-detail` 挂载时若 query 有 symbol/区间则 `setState`；用户之后手改覆盖。不写回服务端。

3. **自动开抽屉**  
   对「本页 `startReplay` 得到的 `replayId`」在 `active.status` 从非终态进入 `done|failed` 时 bump `replayDrawerOpenKey` / 设 open。列表点选逻辑不变。

4. **草稿 strategyId**  
   drawer / shadow 的 `writePaperDraft` 已多数传入；审计两处 CTA，缺则补。i18n 空态补「挂本策略标签」短句。

5. **小机**  
   无新增 API；对照仍一次有界 orders GET。

## Risks

| Risk | Mitigation |
|---|---|
| Query 被书签长期带着 fromMining | toast 后 `router.replace` 去掉 flag |
| 自动开抽屉打扰正在看积木的用户 | 仅本页发起的那次 replay 终态触发；用户可关 |
| 旧回放无 strategyId | 既有 degrade；不伪造 |

## Migration

无 DB 迁移。纯前端行为 + i18n。
