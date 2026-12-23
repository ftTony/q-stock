# strategy-loop-glue Specification

## Purpose

粘合「规则候选采纳 → 策略积木/回放 → 纸上对照」段间上下文，减少默认标的/区间错位与多余点击，不引入向导进度条。

## Requirements

### Requirement: Adopt navigates with mining context for replay prefill
系统 SHALL 在用户从规则候选成功采纳因子并进入新建策略详情时，将本次挖掘配置中的 `symbol`、`assetType`、回放区间（`rangeFrom` / `rangeTo`，日期粒度即可）一并带入详情页，并用于预填右侧回放表单的对应字段。用户仍可修改预填值。若上下文缺失，SHALL 回退到详情页既有默认（不阻塞进入）。

#### Scenario: Adopt with full mining config
- **WHEN** 用户确认采纳且挖掘配置含 symbol、assetType 与区间
- **THEN** 详情页回放表单初始展示上述标的、资产类型与区间（而非无关默认标的）

#### Scenario: Adopt without range context
- **WHEN** 采纳跳转缺少区间字段
- **THEN** 详情页仍打开；区间使用页面原有默认，不报错

### Requirement: Soft draft notice after adopt landing
系统 SHALL 在采纳进入详情后给出一次轻提示（如 toast），说明规则为草稿、建议先确认积木条款再回放。SHALL NOT 强制多步向导或阻塞编辑。

#### Scenario: First land after adopt
- **WHEN** 用户因采纳导航首次进入该策略详情
- **THEN** 可见中性草稿提示文案（不荐股、不情绪标签）

### Requirement: Auto-open result drawer when in-page replay finishes
系统 SHALL 在策略详情页由用户发起的回放任务状态变为 `done` 或 `failed` 时，自动打开既有回放结果抽屉并展示该次回放。SHALL NOT 改变从历史列表点选打开抽屉的行为。

#### Scenario: Replay reaches done
- **WHEN** 本页启动的回放变为完成
- **THEN** 结果抽屉打开且内容对应该 `replayId`

#### Scenario: Replay reaches failed
- **WHEN** 本页启动的回放变为失败
- **THEN** 结果抽屉打开并展示失败说明

### Requirement: Paper draft from replay result carries strategy id
从回放结果抽屉触发的「预填模拟草稿」SHALL 写入当前策略的 `strategyId`（当抽屉上下文有策略 id 时）。打开个股下单时，系统 SHALL 能消费该草稿并保留策略关联（与既有 `consumePaperDraft` 行为一致）。

#### Scenario: Prefill draft with strategy
- **WHEN** 用户在带 `strategyId` 的完成回放抽屉中点击预填模拟草稿
- **THEN** 存储的草稿含该 `strategyId`
