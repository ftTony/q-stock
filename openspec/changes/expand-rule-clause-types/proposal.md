# Proposal

## Why

规则编辑器条件类型过少，挖掘默认因子（RSI、动量等）采纳时只能硬塞成 `break_high` / `price_vs_ma`，用户无法在 Blocks 下拉里直接使用可回放的真实语义。现补齐 3 个高频可执行条件，闭合「挖掘 → 草稿 → 规则编辑 → 回放」而不做成因子 IDE。

## What Changes

- 新增规则条件类型：`rsi_threshold`、`drawdown_from_high`、`momentum_pct`（Zod + Python 回放引擎 + 编辑器下拉/表单 + 摘要文案 + i18n）。
- 入场 / 出场可用集合更新：三类均可进 entry；`drawdown_from_high` 与 `rsi_threshold` / `momentum_pct` 也可用于 exit（与现有对称条款一致）。
- 挖掘「采纳」草稿映射：`rsi_*` → `rsi_threshold`；`mom_*` / `qlib_roc*` → `momentum_pct`；`pct_from_high_*` → `drawdown_from_high`（参数从因子目录带出）。
- **非目标**：不把挖掘全表灌进下拉；不做自定义公式 / 脚本；不做图二式回测整页重做；不新增实时交易条件。

## Capabilities

### New Capabilities

- `strategy-rule-clauses`: 可执行规则条件目录、校验、回放判定语义与 Blocks 编辑体验
- `rule-candidate-mining`: 采纳因子时生成与真实条件类型对齐的规则草稿（本变更增量）

### Modified Capabilities

- （无：主规格库尚未归档相关 capability）

## Impact

- Frontend: `src/lib/strategy/rules.ts`、规则编辑器 / 摘要 / sentence / clause-card / block-edit-modal、相关 i18n
- FastAPI / Worker: `services/api/app/strategy/engine/replay.py`、`mining_tick._draft_rules_from_factor`、对应 pytest
- 小机：条件判定仍在既有回放 Worker 路径，无新增请求路径重计算
