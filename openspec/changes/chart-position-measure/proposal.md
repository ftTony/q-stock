# Proposal

## Why

磁吸与连续画线已落地，但计划可视化仍缺 TradingView 级「多空持仓框」（入场 / 止损 / 目标 + 盈亏比），测量也只有常驻 `datePriceRange`（Δ价 / Δ% / 天数），缺 K 线根数与更贴近「尺子」的测距体验。这两项直接强化「规则 → 模拟 → 复盘」中的**规则落点**与**事实测量**，比继续堆 Fib/Gann/形态模板更贴产品定位。

## What Changes

- 测量分组新增 **多头持仓框**、**空头持仓框**（自定义 overlay）：入场、止损、目标三档价位；分区着色；展示风险回报比（R:R）与价差摘要
- 文案中性：不荐股、不暗示「必涨/必跌」；框仅为计划可视化
- 增强测量：**日期与价格范围**标签补 **K 线根数**；新增可选 **测量尺** 工具（拖拽测距，标签含 Δ价 / Δ% / 根数；交互见 design）
- 工具进入 `LiveDrawingToolId`、测量 flyout、图标、i18n；走既有 `ensureOverlaysForDrawingTool` 懒注册
- **不**做：Pitchfork、回归通道、Gann、形态模板、emoji；**不**做持仓框与 paper 下单/计划模板的自动双向同步（可后续绑定）；**不**做跨周期复现与画线云同步

## Capabilities

### New Capabilities

- `chart-position-drawing`: 多空持仓框画线——入场 / 止损 / 目标可视化与 R:R 摘要
- `chart-measure-ruler`: 测量尺与范围测量——根数增强及尺子工具行为

### Modified Capabilities

- （无；`openspec/specs` 尚无归档的 drawing 主规格；taxonomy / magnet 变更已 complete，本变更以新 capability 承接）

## Impact

- 前端：`chart-drawing-live` / `chart-drawing-groups` / icons / strip、`chart-measure-overlays`（或拆出 `chart-position-overlays`）、`chart-drawing-overlay-ensure`、i18n、纯函数测试
- 无 FastAPI / Worker / 新 API；无额外行情请求
- 小机：仅本地 overlay 计算；单图少量图形与标签，可接受
