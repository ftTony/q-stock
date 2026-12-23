# Tasks

## 1. 文档边界

- [ ] 1.1 更新 `docs/strategy-backtest-direction.md`：写入「有界规则候选挖掘」允许项与仍禁止项；与 PRD `strategy-and-backtest.md` 非目标段落对齐措辞

## 2. P3a — 回放证据包与 walk-forward

- [ ] 2.1 定义 `ReplayEvidence` 类型与序列化；回放/lab 成功结果写入 evidence；单测覆盖必填字段
- [ ] 2.2 回放报告 / lab 结果 UI 展示证据包（完整区间默认主指标）；i18n 局限文案
- [ ] 2.3 实现有界 walk-forward 纯函数 + Worker/API 任务；折数/窗口上限与配额；结果分栏展示；单测

## 3. P3b — 规则候选挖掘

- [ ] 3.1 固定因子目录常量 + 单标的因子序列计算（复用指标 helper）；单测若干因子
- [ ] 3.2 挖掘任务模型（配置/宇宙≤50/状态/结果 JSON）+ API 创建/查询；Worker 串行跑排名与相关矩阵
- [ ] 3.3 `/strategies` 下挖掘 UI：配置（目录勾选、成本、相关阈值、决赛名额）、排名表、相关矩阵、样本外（复用 2.3）、数据不足态
- [ ] 3.4 「采用为规则」：入选 → 候选草稿 → 用户确认后创建/更新 Strategy；未确认不进正式列表；单测/手测路径

## 4. 验收

- [ ] 4.1 相关 vitest + typecheck；手测：旧回放缺 evidence 提示、挖掘超 50 拒绝、采用须确认

## Workflow follow-up

- `/openspec-write-plan` 或直接 `/openspec-apply-change` 按 P3a→P3b 实现
- 归档前确认 direction/PRD 与实现一致
