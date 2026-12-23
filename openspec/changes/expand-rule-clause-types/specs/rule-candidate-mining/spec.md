# Spec Delta

## Purpose

规则候选挖掘在用户采用因子时，生成与可回放条件类型对齐的规则草稿，避免错误映射掩盖因子语义。

## ADDED Requirements

### Requirement: Adopt maps factors to faithful clause drafts
挖掘「采用」生成的规则草稿 SHALL 按因子族映射：`rsi_*` → `rsi_threshold`（period 取自因子，默认 level/op 为可文档化的教育默认值）；`mom_*` 与 `qlib_roc*` → `momentum_pct`（lookback 取自因子）；`pct_from_high_*` → `drawdown_from_high`（lookback 取自因子）。未覆盖的因子族可保留既有保守草稿，但 SHALL NOT 再把 `rsi_*` 映射为 `break_high`。

#### Scenario: Adopt RSI factor
- **WHEN** 用户采用目录中的 `rsi_14`（或同族）因子为规则
- **THEN** 草稿 entry 含 `rsi_threshold` 且 period 为 14，而非 `break_high`

#### Scenario: Adopt momentum factor
- **WHEN** 用户采用 `mom_20`（或 `qlib_roc20`）
- **THEN** 草稿含 `momentum_pct` 且 lookback 为 20
