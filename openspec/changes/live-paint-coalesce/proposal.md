# Proposal

## Why

盘口分笔与 K 线末根已分别做 WS 合并 / `subscribeBar` 增量，但报价仍可能同帧多次 `apply(bar)`，后台 Tab 仍按前台节奏打深度 REST。1 核小机上持续负载仍可再压一档。

## What Changes

- **K 线末根绘制合并**：live quote → `subscribeBar` 走 latest-wins + `requestAnimationFrame`；同帧至多一笔 paint。
- **后台 Tab**：`document.hidden` 时不 flush 图表末根 paint（保留 pending，可见时补一次）；深度 REST 轮询拉长间隔（≥60s）。
- **文档**：`docs/symbol-page-performance.md` 记录审计结论与本切片完成项。

非目标：拆分 `candle-chart.tsx`、React Compiler、服务端 candles TTL、内置指标 Worker、改动盘口已有的 100ms+rAF 合并逻辑（仅加深 hidden 降频）。

## Capabilities

### New Capabilities

- `live-paint-coalesce`: 个股页实时绘制合并与后台 Tab 降频（图表末根 + 深度 REST）

### Modified Capabilities

- （无）

## Impact

- 前端：`candle-chart` live tick 路径、可选 coalesce helper、`use-rail-depth` REST 轮询
- 文档：`docs/symbol-page-performance.md`
- 小机：少主线程 paint 与后台 REST；无新增服务端负载
- 文件行数：helper 外提，避免 `candle-chart.tsx` 再膨胀
