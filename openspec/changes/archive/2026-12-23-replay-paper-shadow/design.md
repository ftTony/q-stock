# Design

## Context

回放结果在 `StrategyReplayResultDrawer` + `StrategyReplayPanel`；模拟单 `PaperOrder.strategyId` / `filledAt` 已存在；复盘 `deviationFlags` 偏情绪标签，**不**复用为轨迹对照。动机见 proposal.md。

## Goals / Non-Goals

**Goals:**

- 抽屉内可读的执行对照；比对逻辑可单测
- 有界查询（user + strategy + symbol + 时间窗）
- 中性文案与空态 CTA

**Non-Goals:**

- `/review`、个股复盘轨入口（二期）
- 规则版本 / rulesHash 钉订单
- 反事实权益差、自动改规则、主图叠加

## Decisions

1. **落点**  
   仅回放结果抽屉，紧挨「预填模拟草稿」之上或之下。备选独立页：拒绝，增加导航断裂。

2. **区间来源**  
   使用该 `StrategyReplay` 存盘的 `rangeFrom`/`rangeTo`（及 symbol/assetType/strategyId）。若历史行缺字段，对照区降级提示「缺少区间」。

3. **配对算法（v1）**  
   - 规则侧：回放 `trades[]` → 按成交日（UTC 或标的日历日）+ `side` 归一  
   - 执行侧：`PaperOrder` status=filled，同 symbol/assetType/strategyId，`filledAt ∈ [from, to]`  
   - 贪心：同日同侧优先一对一匹配；剩余规则腿 → `missed`；剩余执行腿 → `extra`；同日仅异侧残留 → `sideMismatch`  
   - 不按价格/数量做硬匹配（避免滑点噪声主导）  
   备选「序列 DTW」：拒绝，过度复杂。

4. **计算位置**  
   纯函数 `buildReplayPaperShadow(...)` 放在 `src/lib/strategy/`（或 `src/lib/review/` 旁），Vitest 覆盖。数据：浏览器调既有/薄封装 orders 列表 API（须带 strategyId+symbol+时间过滤，`take` 上限如 100）。若现网 API 无过滤，新增只读 query 参数，禁止 `findMany` 无界。

5. **小机**  
   打开抽屉才请求；缓存按 `replayId`；失败软降级。不进 Worker。

6. **文件行数**  
   抽屉若膨胀：抽出 `strategy-replay-shadow-panel.tsx`；比对逻辑不进组件。

## Risks / Trade-offs

- [同日多笔] → 一对一贪心可能误配；文案注明「按日+方向粗匹配」  
- [无标签成交被忽略] → 空态强调挂标签；可选次要计数「同标的未挂标签笔数」但不进主偏差  
- [时区] → 统一用回放 bar 的日界与 filledAt 转同一日历日；单测钉死  
- [用户把对照当收益审计] → 文案 + 无 PnL 主指标

## Migration Plan

- 纯加性 UI/API；无 schema 迁移  
- 回滚：隐藏对照面板即可

## Open Questions

- 无（`/review` 复用留待二期变更）
