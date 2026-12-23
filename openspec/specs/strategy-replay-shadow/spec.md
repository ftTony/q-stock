# strategy-replay-shadow Specification

## Purpose

在策略回放结果上，将钉死的规则成交轨迹与同区间、同标签的用户模拟成交并列，用中性偏差帮助理解执行与规则的差异，服务「回放 → 模拟 → 复盘」闭环。

## Requirements

### Requirement: Shadow compare uses replay-pinned trades and tagged fills
系统 SHALL 以该次回放结果中的成交序列为规则轨迹，并以当前用户在同一 `symbol`、同一 `assetType`、同一 `strategyId`、且 `filledAt` 落在该次回放配置区间内的已成交模拟单为执行样本进行对照。SHALL NOT 使用事后改写的最新规则重新生成轨迹作为对照基准。

#### Scenario: Open shadow on completed replay
- **WHEN** 用户打开状态为完成的回放结果抽屉且存在 `strategyId` 与区间
- **THEN** 可见「执行对照」区域，并按上述口径加载有界模拟成交样本

#### Scenario: Missing strategy id
- **WHEN** 回放记录缺少可关联的 `strategyId`
- **THEN** 对照区说明无法按策略标签匹配，并引导在模拟下单时挂标签（不伪造偏差）

### Requirement: Neutral deviation types without counterfactual PnL headline
对照 SHALL 至少报告：漏做信号（规则轨迹有成交日/侧、执行样本无对应）、多做一笔（执行样本有、规则轨迹无对应）、方向不一致（同日存在但侧别不同）。呈现 SHALL 使用中性措辞与计数/列表。主标题与摘要 KPI SHALL NOT 为反事实收益差额（如「少赚 X%」）。

#### Scenario: Missed signal listed
- **WHEN** 回放在某交易日有买入信号成交且区间内无同日同侧已成交模拟单
- **THEN** 对照结果计入漏做信号并可查看该条摘要

#### Scenario: No counterfactual return banner
- **WHEN** 对照区渲染完成（含有偏差或无偏差）
- **THEN** UI 不出现以反事实收益差额为主的标题或首位指标

### Requirement: Empty and failure soft paths
当区间内无带该策略标签的已成交模拟单时，系统 SHALL 显示空态说明，并提供既有「预填模拟草稿」或前往个股下单的下一步。查询失败时 SHALL 显示可重试的错误说明，SHALL NOT 用空列表假装「零偏差」。

#### Scenario: No tagged fills in range
- **WHEN** 对照查询成功但样本数为 0
- **THEN** 显示空态与下一步 CTA，不显示「完美执行」类文案

#### Scenario: Fill query fails
- **WHEN** 模拟成交查询失败
- **THEN** 对照区显示错误提示且可再次尝试加载
