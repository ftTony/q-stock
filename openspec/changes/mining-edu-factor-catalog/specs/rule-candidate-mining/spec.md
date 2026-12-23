# Spec Delta

## Purpose

在有界标的宇宙上，用固定、可解释的教育向技术因子目录挖掘规则候选；经用户确认后进入策略实验室，服务「规则 → 回放 → 模拟 → 复盘」，不做全市场选股或收益竞赛。

## ADDED Requirements

### Requirement: Educational curated factor catalog
挖掘工作台 SHALL 提供固定教育因子目录，规模约 25–40 个，至少覆盖动量、均线偏离、K 线结构、波动、成交量相对、价量相关与高低点位置等主题；因子序列 SHALL 仅基于 OHLCV 在 Python 中计算；SHALL NOT 提供任意上传自定义脚本，SHALL NOT 本期引入 alpha101、gtja191 或依赖财务 PIT 的 fundamental 因子。

#### Scenario: Browse grouped catalog
- **WHEN** 用户打开规则候选左栏因子区
- **THEN** 可见按主题分组的因子清单并可多选；每组有清晰标题

#### Scenario: Default starter selection
- **WHEN** 用户首次打开挖掘配置且尚未改动勾选
- **THEN** 系统默认仅勾选一小撮入门因子（约 6–8 个，含动量与均线偏离等），而非全选

### Requirement: Per-job factor selection cap
单次挖掘任务勾选的因子数量 SHALL 有硬上限（实现选定具体数字并在 UI 披露，建议 ≤20）；超过上限时 SHALL 拒绝创建任务并提示；目录可浏览全部教育因子，但单次运行不得无界勾选。

#### Scenario: Reject over-cap selection
- **WHEN** 用户勾选超过上限的因子并点击发现
- **THEN** 任务不被创建，并提示当前上限

#### Scenario: Accept within-cap selection
- **WHEN** 用户勾选不超过上限的因子并启动挖掘
- **THEN** 任务进入后台并由 Python Worker 执行既有 IC/IR/相关矩阵流程

### Requirement: Qlib-aligned formula attribution
对齐 Microsoft Qlib Alpha158 / 公开价量窗公式的教育因子 SHALL 在代码或 NOTICE 中标明来源与 Apache-2.0 归属；SHALL NOT 复制上游研报/论文叙述性文案作为产品文案；因子展示名 SHALL 使用产品中性命名（可 i18n）。

#### Scenario: Catalog entry discloses theme not tips
- **WHEN** 用户查看因子目录项
- **THEN** 可见中性名称与分组；无荐股或收益承诺措辞
