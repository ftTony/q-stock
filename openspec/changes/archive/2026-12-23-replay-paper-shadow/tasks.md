# Tasks

## 1. Compare core (TDD)

- [x] 1.1 实现 `buildReplayPaperShadow`（日+侧贪心配对 → missed / extra / sideMismatch）+ Vitest（含空样本、同日多笔）
- [x] 1.2 确认回放抽屉可拿到 `rangeFrom`/`rangeTo`/`strategyId`/`symbol`/`assetType`/`trades`；缺字段时 UI 降级文案

## 2. Data access

- [x] 2.1 为模拟成交增加有界查询（user + strategyId + symbol + assetType + filledAt 窗，`take` 上限）；复用或扩展 `GET /api/trading/orders`（或专用 shadow 端点），禁止无过滤全表
- [x] 2.2 前端 hook：按 `replayId` 缓存；失败可重试

## 3. Drawer UI

- [x] 3.1 抽出 `strategy-replay-shadow-panel.tsx`：计数 + 列表 + 口径说明；无反事实收益主标题
- [x] 3.2 空态接预填草稿 / 个股链接；挂入 `strategy-replay-result-drawer`
- [x] 3.3 i18n（至少 zh-CN / en，其余 locale 同步键）

## 4. Verification

- [x] 4.1 Vitest + 触及文件 typecheck；源文件 &lt;500 行
- [x] 4.2 手验：完成回放 → 抽屉见对照；无标签成交时空态；有同日漏做时出现 missed
