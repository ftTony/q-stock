# Spec Delta

## Purpose

定义策略规则可执行条件类型的校验、回放判定与 Blocks 编辑体验，使条件语义可机器判定、可回放验证，服务「规则 → 回放 → 复盘」。

## ADDED Requirements

### Requirement: Three new executable clause types
系统 SHALL 支持以下规则条件类型，并纳入 Zod（或等价）校验与 Python 回放引擎：`rsi_threshold`（period、level、op ∈ {gt, lt, cross_up, cross_down}）、`momentum_pct`（lookback、pct、op ∈ {gt, lt}）、`drawdown_from_high`（lookback、pct）。无效参数 SHALL 在保存/回放前被拒绝。

#### Scenario: Validate rsi_threshold
- **WHEN** 用户保存含 `rsi_threshold` 且 period∈[2,100]、level∈[1,99]、op 合法的规则
- **THEN** 校验通过并可进入回放

#### Scenario: Reject invalid momentum_pct
- **WHEN** `momentum_pct.lookback` 小于 1 或 `pct` 非正
- **THEN** 校验失败且不启动回放

### Requirement: Replay semantics for new clauses
回放引擎 SHALL 按收盘价序列判定：`rsi_threshold` 使用标准 RSI(period) 与 level/op（含跨阈值的 cross_up/cross_down）；`momentum_pct` 使用 `(close[i]/close[i-lookback]-1)*100` 与 pct/op 比较；`drawdown_from_high` 在 lookback 窗口最高价相对当前收盘跌幅 ≥ pct 时为真。样本不足（窗口未满）时该条件 SHALL 视为未触发（false），SHALL NOT 伪造信号。

#### Scenario: Insufficient bars for RSI
- **WHEN** 当前索引不足以计算 RSI(period)
- **THEN** 含该条件的入场判定为未满足；出场侧该条件不单独触发退出

#### Scenario: Drawdown from high triggers exit
- **WHEN** 持仓中且自 lookback 高点回撤达到配置 pct
- **THEN** `drawdown_from_high` 出场条件可触发平仓

### Requirement: Blocks editor exposes new clause types
策略 Blocks 条件编辑器 SHALL 在入场类型中提供 `rsi_threshold`、`momentum_pct`、`drawdown_from_high`；在出场类型中至少提供上述三者及既有出场类型。编辑表单、条件摘要句与类型下拉文案 SHALL 使用中性说明，SHALL NOT 含荐股措辞。

#### Scenario: Add RSI clause from dropdown
- **WHEN** 用户在入场块打开类型下拉并选择 RSI 阈值类条件
- **THEN** 可见 period / level / 方向控件，完成编辑后画布摘要反映该条件

#### Scenario: Add drawdown clause on exit
- **WHEN** 用户在出场块添加自高点回撤条件并设置 lookback 与 pct
- **THEN** 条件出现在出场列表且可用中性文案摘要
