# Proposal

## Why

个股主图在缩放过密、高频 tick、以及进页立刻挂满用户指标时，主线程 canvas 仍偏重。默认指标已偏瘦（MA + VOL），但 **可见蜡烛密度、末根 paint 上限、指标首帧时机** 还能再压一档，贴合 1 核小机。

## What Changes

- **可见 K 线密度**：图表 init / 视口 reset 后应用默认 `barSpace≈10`；通过 layout `barSpaceLimit.min`（约 6）限制最密缩放，减少同屏蜡烛与全量重绘成本。
- **末根 paint 封顶**：在既有 rAF latest-wins coalesce 上增加 `minIntervalMs≈33`（约 30fps）；hidden Tab 行为不变（只囤、回前台补一刷）。
- **指标首帧 defer**：init 后先 sync alwaysOn（VOL），下一动画帧再 sync 用户开关指标，缩短首屏卡顿。

非目标：砍默认指标集、改 intraday 内存条上限、OffscreenCanvas / 换库、React Compiler、服务端 candles TTL、交互 wheel 节流（本轮不做）。

## Capabilities

### New Capabilities

- `chart-paint-budget`: 主图绘制预算（默认/最小 bar 间距、live 末根帧率上限、指标首帧 defer）

### Modified Capabilities

- （无 — `live-paint-coalesce` 尚未归档进 `openspec/specs/`；本变更将帧率上限并入 `chart-paint-budget`，实现上扩展既有 coalesce helper）

## Impact

- 前端：`live-bar-paint-coalesce`、`use-candle-chart-init` / view reset、`syncCandleIndicators` 调用时机
- 文档：`docs/symbol-page-performance.md` 记一笔
- 小机：少可见蜡烛重绘、盘中 paint 封顶、首屏少一次指标同步风暴
- 无 API / 协议变更
