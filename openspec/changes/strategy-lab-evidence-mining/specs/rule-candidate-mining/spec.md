# Spec Delta

## Purpose

在有界标的宇宙上，用固定技术因子目录挖掘可解释的规则候选，经用户确认后进入策略实验室；服务「规则 → 回放 → 模拟 → 复盘」，不做全市场选股或收益竞赛。

## ADDED Requirements

### Requirement: Mining console embedded in strategies lab
规则候选挖掘控制台 SHALL 作为 `/strategies` 实验室内的「规则候选」Tab（或等价模式）提供，采用左配置 / 右结果布局；SHALL 使用应用壳既有 `qt-*` / `wb-shell` 控件与 token，SHALL NOT 复刻第三方深蓝全站导航或独立「因子库」商业页；本期 SHALL NOT 以独立 `/strategies/mining` 路由为主入口。

#### Scenario: Open rule-candidate tab
- **WHEN** 已登录用户在策略实验室切换到「规则候选」
- **THEN** 可见左配置栏与右结果区（排名表；有结果时含相关矩阵与样本外区域），且视觉与实验室其余 Tab 一致

### Requirement: Fixed factor catalog for mining
挖掘工作台 SHALL 提供固定因子目录（至少覆盖动量、均线偏离、超买超卖类，基于现有指标能力），用户可勾选参与挖掘的因子；SHALL NOT 允许任意上传自定义因子脚本作为本期范围。

#### Scenario: Open mining configuration
- **WHEN** 用户打开规则候选挖掘配置（左栏）
- **THEN** 可见分组因子清单并可多选；无自由代码编辑器作为主路径

### Requirement: Bounded universe only
挖掘任务的标的宇宙 SHALL 限制为用户自选和/或显式小篮子，并有硬上限（实现选定具体数字并在 UI 披露，建议 ≤50）；SHALL NOT 在请求路径对全市场成分做即时挖掘。因子序列、IC/IR、相关矩阵与入选逻辑的计算 SHALL 在 **Python** 中执行。

#### Scenario: Start mining with watchlist universe
- **WHEN** 用户选择自选（或 ≤ 上限的篮子）并启动挖掘
- **THEN** 任务进入后台并由 Python Worker 执行；宇宙大小超过上限时被拒绝并提示

### Requirement: Educational ranking metrics
挖掘结果表 SHALL 展示教育向指标（至少含方向、综合分、IC、IR 中的可实现子集，以及覆盖/状态），并附简短说明：相关强度与稳定性用于理解特征，不是荐股或收益承诺。

#### Scenario: View factor ranking table
- **WHEN** 挖掘任务完成
- **THEN** 用户可见因子排名表与中性说明文案；无「稳赚」「必选」类措辞

### Requirement: Selection yields drafts only
将因子标为入选或生成候选时，系统 SHALL 仅产生**候选规则草稿**（可预览条件摘要）；正式策略仅在用户明确「采用为规则 / 保存策略」后创建或更新。

#### Scenario: Adopt a selected factor as rule
- **WHEN** 用户对某入选因子执行采用
- **THEN** 进入策略编辑或创建流程且须确认；未确认前不出现在「我的策略」正式列表

#### Scenario: Correlation filter before finalists
- **WHEN** 用户设置相关阈值并限制决赛名额
- **THEN** 系统在入选集合上按阈值去相关后给出不超过名额的候选，并展示相关矩阵或等价摘要（样本不足时明示）

### Requirement: Mining shares cost and walk-forward assumptions
挖掘配置中的成本（佣金/印花/滑点等适用项）与样本外设置 SHALL 与规则回放证据包口径一致或可映射；样本外图表可复用 walk-forward 能力。

#### Scenario: Insufficient samples
- **WHEN** 宇宙或区间导致样本不足以计算某指标或环境对比
- **THEN** UI 显示数据不足说明，不伪造数值
