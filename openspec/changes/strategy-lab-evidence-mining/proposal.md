# Proposal

## Why

规则实验室已有单标的回放、对比与参数小表，但结果页对假设/局限披露不足，缺少滚动样本外；用户也希望借鉴 TSP 的「因子挖掘」能力。钱力股定位是学习向「规则 → 回放 → 模拟 → 复盘」，须把挖掘改造成**规则候选工厂**（可解释、须人工确认），并加深回放**证据包与稳健性**，避免滑向量化 IDE 或全市场扫盘。

## What Changes

- **运行时语言（BREAKING 相对现 TS 回放内核）**：**策略规则执行引擎、日 K 回测/回放、walk-forward、规则候选（因子）挖掘** 一律用 **Python** 实现（落在 `services/api`，由现有 Python Worker 队列执行）。Next.js 仅负责任务创建、鉴权、读结果与 UI；逐步停用 `src/lib/strategy/replay-engine.ts` 热路径。
- **回放证据包**：每次规则回放/实验室报告强制展示区间、复权、成交时点、滑点/费用、条数上限与局限文案；默认完整区间 + 基准对照。
- **滚动样本外（walk-forward）**：有界折数，Python Worker 串行计算，结果与样本内分开展示。
- **规则候选挖掘（瘦身因子挖掘）**：固定指标目录（动量/均线偏离/RSI/ATR 等）；宇宙限定自选或小篮子；输出 IC/IR/Score 等教育向指标与相关矩阵；「入选」仅生成候选规则草稿，用户确认后才写入策略。
- **挖掘控制台 UI**：嵌在 `/strategies` 实验室内「规则候选」Tab（非独立全站导航）；左配置 / 右排名+相关矩阵+样本外；视觉用 `qt-*` / `wb-shell`，不复刻 TSP 深蓝皮肤与「因子库」页。
- **文档**：修订 `docs/strategy-backtest-direction.md` / PRD 措辞——允许「规则候选挖掘」+ Python 引擎；仍禁止 ML 选股、遗传优化、全市场扫、收益排行榜。

非目标：TSP 式左侧全站导航；因子库商业化排行；独立 `/strategies/mining` 路由（本期）；自动变正式策略；Tick/L2；实盘自动交易；请求路径重算全宇宙；Celery/Kafka；在浏览器跑回测内核。

## Capabilities

### New Capabilities

- `strategy-replay-evidence`: 规则回放证据包与滚动样本外
- `rule-candidate-mining`: 有界宇宙上的规则候选（因子）挖掘与人工采用

### Modified Capabilities

- （无 — 主 specs 尚未归档相关能力；本变更新增上述两条）

## Impact

- Python：`services/api/app/strategy/`（引擎、回测、挖掘、证据/walk-forward）；Worker tick 认领 `StrategyReplay` / mining / lab jobs（承接 `python-worker` 未移植部分）
- FastAPI：策略相关 API 已部分在 `app/api/v1/strategies.py`；扩展创建挖掘任务与读报告；规则 JSON 契约与前端对齐
- 前端：`/strategies` TypeScript UI；「规则候选」Tab + `src/components/strategy/mining/*`；不再依赖 TS `replay-engine` 做计算
- DB：回放/报告 JSON 增 `evidence` / `walkForward`；挖掘任务结果；候选草稿
- 文档与 i18n；小机：单 Worker 串行、配额；可保留短过渡期 TS 回放只读对照后删除热路径
