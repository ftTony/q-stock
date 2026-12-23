# Design

## Context

见 proposal.md — Why。现状：`src/lib/strategy/replay-engine.ts` 单标的日 K 长只；`run-lab-report` 支持对比/参数表/篮；配额见 `replay-quota`。无因子挖掘表；方向文档曾排除因子库克隆——本变更以「规则候选」修订产品边界。

## Goals / Non-Goals

**Goals:**

- 回放/报告持久化并展示证据包；walk-forward 有界串行
- 挖掘：固定目录 + 有界宇宙 + 排名/相关/候选草稿 → 人工采用
- Worker 承担重算；请求路径只创建任务与读结果

**Non-Goals:**

- 全市场扫、遗传/贝叶斯优化、ML 选股、收益排行榜
- 自定义因子脚本 IDE、TSP 全站导航复制
- 实盘自动交易；Tick/L2

## Decisions

1. **分期落地**  
   - **P3a**：证据包 schema + 回放报告 UI + walk-forward API/任务  
   - **P3b**：挖掘页 + 因子目录 + 任务 + 候选采用  
   同一 OpenSpec change，tasks 按阶段勾选。

2. **宇宙上限**  
   默认硬顶 **50** 标的（自选截断或用户建篮）；配置常量 `RULE_MINING_MAX_SYMBOLS`，UI 与错误文案披露。

3. **因子目录**  
   代码内常量目录（动量多窗、距 MA/EMA、RSI、ATR% 等），计算复用图表/指标 helper 或 `lib/indicators` 纯函数；不引入新脚本运行时。

4. **IC/IR 口径（教育向）**  
   日频：因子值与下一交易日收益的 Spearman/Pearson（实现选定一种并写进证据）；IR≈IC 均值/标准差跨滚动窗。样本不足则标 `insufficient`。

5. **候选规则映射**  
   入选因子 → 草稿规则 JSON 模板（如「因子 z-score / 分位突破」+ 方向）；用户在策略表单确认参数后再 `Strategy` CRUD。

6. **存储**  
   - 回放：`StrategyReplay.result` / lab report JSON 增加 `evidence`、可选 `walkForward`  
   - 挖掘：`StrategyMiningJob`（或 LabReport kind=`mining`）存配置、排名、相关矩阵、候选列表  
   优先扩展现有 LabReport 若字段足够，避免表爆炸——实现时选一并在 tasks 写明。

7. **小机**  
   挖掘与 walk-forward 一律 `pending→running` Worker；单任务超时；日配额与回放配额合并或分桶（design 倾向分桶 `mining` cost≥回放）。

## Risks / Trade-offs

- [用户把 IC 当荐股] → 强制教育文案；无排行榜主标题  
- [50 标的仍重] → 限制因子勾选数、折数、最长日历跨度  
- [与旧「非目标」冲突] → 同步改 direction/PRD 措辞为「禁止全市场因子工厂，允许有界规则候选」  
- [双栈 Python] → 本期仍以 TS Worker/现有 replay 路径为主，不强制移植 Tivelo

## Migration Plan

纯加字段与新页；旧回放无 evidence 时 UI 显示「旧报告缺少证据包」并提示重新跑。回滚：藏入口与任务类型即可。

## Open Questions

无（宇宙 50、分期 P3a→P3b 已定）。入口文案默认「规则候选」；若产品要显示「因子」一词，须同时保留教育说明。
