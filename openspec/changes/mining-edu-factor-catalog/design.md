# Design

## Context

既有 `services/api/app/strategy/factors/`（catalog / series / metrics）与规则候选 UI 已可运行 6 因子挖掘。用户确认方案 1：精选教育集（~32），stdlib 重写对齐 qlib158 价量窗，不搬整库。小机 1GB；相关矩阵随因子数平方增长。See proposal.md — Why。

## Goals / Non-Goals

**Goals:**

- 目录扩至约 32 个可解释 OHLCV 因子；分组 + 默认少选 + 单次勾选 ≤20
- 公式与 qlib158 公开定义对齐处写清归属；pytest 覆盖关键系列
- UI 用既有 `qt-*` 分区列表，文件保持 <500 行（可抽分组组件）

**Non-Goals:**

- 整库 qlib158 / Alpha Zoo 子树 / pandas 算子层
- alpha101、gtja191、fundamental
- 改变宇宙上限（仍 ≤50）或挖掘任务队列模型

## Decisions

1. **重写而非 vendoring**  
   在 `series.py`（或拆出 `series_qlib.py`）用纯 Python 实现窗特征；不引入 pandas。  
   *备选：* 拷贝 Vibe `zoo/qlib158` + pandas → 内存与依赖成本过高，否决。

2. **固定目录表（约 32）**  
   - 保留：`mom_5/20`，`ma_dev_20/60`，`rsi_14`，`atr_pct_14`  
   - 增补动量：`mom_10`，`mom_60`，`qlib_roc5/10/20`（`close_{t-n}/close`）  
   - 均线：`ma_dev_5`，`ma_dev_10`  
   - K 线：`qlib_kmid`，`qlib_klen`，`qlib_kup`，`qlib_klow`  
   - 波动：`qlib_std5`，`qlib_std20`，`rsv_14`，`bb_width_20`  
   - 量：`vol_rel_5`，`vol_rel_20`，`qlib_corr20`  
   - 位置：`pct_from_high_20/60`，`pct_from_low_20`  
   - 可选再补 `qlib_ksft`、`mom` 对称项使总数落在 28–34  
   `group` 字段：`momentum` | `ma` | `candle` | `volatility` | `volume` | `position`  
   `defaultSelected: true` 仅：`mom_5`，`mom_20`，`ma_dev_20`，`ma_dev_60`，`rsi_14`，`atr_pct_14`（及可选 `qlib_roc20`）

3. **勾选上限 `RULE_MINING_MAX_FACTORS = 20`**  
   API 创建与 Worker 双检；UI 计数与禁用超额。

4. **前端默认勾选**  
   优先读 catalog 的 `defaultSelected`；若无字段则按 id 白名单。分组标题用 i18n。

5. **Adopt 草稿**  
   `mom_*` / `ma_dev_*` / `qlib_roc*` → 价 vs MA；其余沿用 break_high 兜底（与现 `mining_tick` 一致扩展前缀）。

6. **归属**  
   `services/api/app/strategy/factors/NOTICE`（或模块头注释）引用 Microsoft Qlib Apache-2.0 与公式事实性重实现；产品文案不抄 Vibe/研报叙述。

## Risks / Trade-offs

- [相关矩阵变大] → 勾选硬顶 20；默认 6–8  
- [公式与上游浮点差] → pytest 黄金样例允许小误差；文档标明教育近似  
- [catalog 变长撑破侧栏] → 分组 + 组内滚动；不默认展开全部详情  
- [i18n 键爆炸] → `miningFactor_<id>` + `miningGroup_<group>` 模式

## Migration Plan

- 纯加性：旧任务 config 仍合法；新 catalog 向后兼容  
- 回滚：恢复短 catalog + 去掉上限校验即可  
- 无需 DB migration

## Open Questions

- （无；目录具体 id 以实现 tasks 中表为准，可在实现时 ±2 个微调）
