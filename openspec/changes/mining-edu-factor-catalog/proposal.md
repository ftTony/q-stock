# Proposal

## Why

规则候选挖掘目录目前仅 6 个因子，难以支撑「可解释规则工厂」的学习路径。用户希望引入 Vibe-Trading / qlib158 风格的价量窗特征，但全量 ~150–460 因子会压垮 1GB 小机与相关矩阵，也偏离教育向产品定位。需在固定目录内扩到精选教育集，并保持 OHLCV + Python Worker 边界。

## What Changes

- 将挖掘固定因子目录扩至约 **32** 个教育向因子：保留现有动量/均线偏离/RSI/ATR，并 **stdlib 重写** 一组对齐 qlib158 的价量窗（ROC、K 线结构、波动、量比、价量相关、高低点位置等）。
- 目录按主题分组；UI 分组勾选；**默认仅勾选一小撮**（约 6–8）。
- 单次挖掘勾选硬顶 **20**，防止相关矩阵与 Worker 过载。
- 补充 qlib 公式归属（NOTICE/注释）；**不**引入 alpha101 / gtja191 / 财务因子 / pandas 整库子树。
- 扩展 `adopt` 草稿规则映射与 i18n 因子名。

## Capabilities

### New Capabilities

- `rule-candidate-mining`: 有界宇宙上的规则候选挖掘；本变更扩展其固定教育因子目录、分组默认勾选与单次勾选上限（承接已完成的 `strategy-lab-evidence-mining` 行为）

### Modified Capabilities

- （无 — 主 `openspec/specs/` 尚未归档；以本 delta 为准）

## Impact

- Python：`services/api/app/strategy/factors/`（catalog / series / 可选 NOTICE）、`mining_tick` 勾选上限与草稿映射、pytest
- FastAPI：catalog API 返回 `group` / `defaultSelected`（若需）或前端按约定默认
- 前端：`rule-candidate-console` 分组列表、默认勾选、勾选上限提示
- i18n：`messages/*` 因子与分组文案
- 小机：勾选上限 + 默认少选；仍禁止请求路径全市场挖掘
