# Spec Delta

## Purpose

强化规则回放结果的可核对性与稳健性：强制披露计算假设，并提供有界滚动样本外，帮助用户理解规则代价而非追逐最优窗收益。

## ADDED Requirements

### Requirement: Replay evidence pack is always visible
每次成功完成的规则回放或实验室报告 SHALL 展示证据包，至少包含：标的、日期区间、复权约定、成交时点假设、滑点/费用假设、历史条数上限、生成时间，以及中性局限说明（历史不等于未来、学习向）。

#### Scenario: Open a completed replay report
- **WHEN** 用户打开一条已完成的单标的回放报告
- **THEN** 页面在收益曲线之外可见完整证据包字段，且不含稳赚/必胜类文案

#### Scenario: Lab compare uses shared assumptions
- **WHEN** 用户查看同标的同区间的双规则对比报告
- **THEN** 双方共用同一套证据包假设，并在 UI 中明示

### Requirement: Default view prefers full sample over cherry-picked window
回放结果默认视图 SHALL 展示用户所选完整区间的结果与基准对照（若有）；不得默认只展示收益最高的子区间。

#### Scenario: Report lands on full-range metrics
- **WHEN** 回放任务成功完成并打开结果页
- **THEN** 首屏主指标基于完整所选区间，而非系统自动挑选的最优子窗

### Requirement: Bounded walk-forward out-of-sample
系统 SHALL 支持对单标的日 K 规则回放运行有界滚动样本外（折数与窗口长度有上限），由 **Python Worker**（或同进程策略 job 排水）串行计算；样本外曲线/指标与样本内结果分开展示，并标注折数与训练/测试划分。

#### Scenario: User runs walk-forward on a strategy
- **WHEN** 用户在容量允许下对某策略+标的启动 walk-forward
- **THEN** 任务进入后台队列并由 Python 执行；完成后可见逐折样本外摘要，且未阻塞 HTTP 请求路径做全量重算

#### Scenario: Quota or fold limit exceeded
- **WHEN** 请求超过折数上限或用户日配额
- **THEN** 系统拒绝或降级并给出可理解说明，不启动无界计算

### Requirement: Python executes rule replay
规则回放与实验室批处理（对比/参数表/篮，若在本变更范围启用）的成交与指标计算 SHALL 在 Python 策略引擎中执行；应用前端 MUST NOT 将 TypeScript `replay-engine` 作为生产热路径。

#### Scenario: Replay job drained by Python worker
- **WHEN** 存在 `pending` 的策略回放任务且 Worker 运行
- **THEN** Python 侧认领并写入结果（含证据包字段）；失败时任务标记失败且进程不退出
