# Design: 画线 · 范围测量 + 锚定 VWAP

**日期：** 2026-12-14  
**状态：** 已批准 · 已落地  
**范围：** `/symbol` 主图画线条（klinecharts 自定义 overlay）

## Intent

补齐对照 TradingView「预测 / 成交量 / 范围测量」菜单后的**高价值缺口**：测量高低差与时长、从锚点起的 VWAP。服务「读价 → 标计划价位 → 复盘」，不做喊单预测玩具。

## Goals

1. 左侧画线条新增 **测量** 分组：至少一种「日期+价格范围」工具（可覆盖价格范围 / 日期范围）。
2. 新增 **锚定 VWAP**（两点或一点锚 + 向右延伸至最新 bar）。
3. 切换工具仍只 `createOverlay`，不重拉 K 线；overlay 可持久在当前会话（与现有画线一致）。
4. 单文件 &lt;500 行；自定义 figure 抽 sibling 模块。

## Non-goals / Anti-goals

- 不做：多头/空头头寸、头寸预测、幽灵 K、Bars Pattern、扇形 Projection。
- 不做：固定范围 / 锚定成交量分布（Volume Profile）本轮。
- 不全量复刻 TV；菜单不灰显占位「即将上线」预测项。
- 不把测量结果写成荐股文案。

## Approaches considered

| 方案 | 内容 | 取舍 |
|---|---|---|
| A. 只做测量矩形+标签 | `datePriceRange` 两点框 + Δ% / Δ价 / 天数 | 最快闭环 |
| B. A + 锚定 VWAP | 再加 `anchoredVwap` 自定义 overlay | 计划采用 |
| C. 再加 Volume Profile | 按价位聚合 volume | 工作量大，本轮不做 |

**选定：B**

## Design

### 1. 工具目录

在 [`chart-drawing-groups.ts`](../../src/components/charts/drawing/chart-drawing-groups.ts) 增加 strip 组：

| group id | tools | 说明 |
|---|---|---|
| `measure` | `datePriceRange` | 两点对角：矩形 + 中心/边标注（Δ价、Δ%、bar 数或日历天） |
| （同组或旁挂） | `anchoredVwap` | 一点锚（或两点定区间起点）；从锚点 bar 起算累计 VWAP 曲线到可见右端 |

`LiveDrawingToolId` / `chart-drawing-live.ts` 注册上述 id。  
i18n：`drawMeasureGroup`、`drawDatePriceRange`、`drawAnchoredVwap`（各 locale）。

### 2. Overlay 实现

新模块（建议）：

- [`chart-measure-overlays.ts`](../../src/components/charts/drawing/chart-measure-overlays.ts) — `datePriceRange` figures + `ensureMeasureOverlays`
- [`chart-avwap-overlay.ts`](../../src/components/charts/drawing/chart-avwap-overlay.ts) — 锚定 VWAP 折线；读 chart `getDataList()` 从锚点 timestamp 起累加 `Σ(typical*vol)/Σ(vol)`，`typical=(h+l+c)/3`

注册入口：与 `ensureShapeOverlays` / fib 一样在 chart init 路径 idempotent register。

`datePriceRange`：

- `totalStep: 3`（两点完成，同 rect）
- figures：rect 描边；文字（价格差、涨跌%、跨度）；可选竖/横箭头暗示
- 样式走现有 drawing style bar（描边色/线宽）

`anchoredVwap`：

- `totalStep: 2`（单击锚点完成）
- figures：折线（坐标由 dataList→pixel）；锚点小圆
- 无 volume 时降级：用 close 简单均线并在 tip 弱提示（或跳过绘制点数）
- 数据点 cap（例如最多 2000 points 抽稀）——小机友好

### 3. UI

- Drawing strip 第五组图标（尺子/测量）
- 图标：`chart-drawing-icons.tsx` 增加 `datePriceRange` / `anchoredVwap` / `measureGroup`
- 教程一句：测量用于标计划空间；AVWAP 用于锚点后均价对照——不荐股

### 4. 测试

- figure 纯函数单测：给定两坐标 + 假 OHLC，断言标签字符串与线段点数
- AVWAP：固定 bars 序列，断言末点 VWAP 数值
- `isLiveDrawingTool` / catalog 含新 id

### 5. PRD 同步

更新 [`docs/prd/symbol-workbench-chart-tools.md`](../prd/symbol-workbench-chart-tools.md) §3 增加「测量组」与非目标列表（预测组整组不做）。

## Acceptance

- [ ] 画线条可见「测量」组；可选 datePriceRange、anchoredVwap
- [ ] 拉框后可见 Δ价 / Δ% / 跨度；可删可改样式
- [ ] 锚定 VWAP：点选后出现曲线，随可见数据延伸；切周期不丢会话内其它画线
- [ ] 无 Volume Profile / 预测工具入口
- [ ] 相关单测通过；触及文件 &lt;500 行

## Builder notes

- 优先复用 `rect` 的两点交互与 `createPointFigures` 模式。
- AVWAP 不要在每次 mousemove 全表扫描：缓存锚点 index，仅从 index 累加。
- 涨跌色跟用户 `changeColorScheme`（测量标签用 up/down token）。
