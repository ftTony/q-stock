# Proposal

## Why

规则回放与模拟执行目前只靠「预填草稿」弱连接，用户看不到同区间、同标签下「规则轨迹 vs 实际下单」的中性偏差，闭环停在回放报告。方向文档要求并列呈现执行差异，且禁止反事实收益主标题。

## What Changes

- 在**策略回放结果抽屉**增加「执行对照」区块：同一 `symbol` + `strategyId` + 该次回放区间内的已成交模拟单，对照该次回放成交序列。
- 输出中性偏差类型与计数（漏做信号 / 多做一笔 / 方向不一致），附口径说明；区间内无带标签模拟单时引导预填草稿或去下单。
- **SHALL NOT** 以「少赚 / 可多赚 X%」作主标题或主 KPI；本期不做 `/review` 与个股复盘轨（二期复用同一比对库）；不做规则版本系统。

## Capabilities

### New Capabilities

- `strategy-replay-shadow`: 回放结果与同口径模拟成交的执行对照（比对语义、空态、抽屉呈现）

### Modified Capabilities

- （无：主规格库尚未归档相关 capability）

## Impact

- Frontend: `strategy-replay-result-drawer`、新建对照面板/比对纯函数；i18n
- Data: 读取已有 `PaperOrder`（`strategyId` / `filledAt` / symbol）与回放 `result.trades`；优先客户端或轻量 API，避免请求路径全表扫描（按 user+strategy+symbol+时间有界查询）
- 小机：单次回放抽屉打开时一次有界查询；无全市场、无 Worker 重算
