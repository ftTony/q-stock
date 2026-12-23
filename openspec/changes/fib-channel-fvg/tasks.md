# Tasks

## 1. Fib 通道

- [x] 1.1 新增 `chart-fib-channel.ts`：`buildFibChannelFigures` + register；单测覆盖三点通道线数/软带
- [x] 1.2 接入 `LiveDrawingToolId`、`FIB_TOOLS`、icons、`FIB_TOOLS` ensure 集、`ensureFibOverlays` 注册

## 2. FVG

- [x] 2.1 新增 `chart-price-action-overlays.ts`：`buildFairValueGapFigures` + ensure；单测矩形与标签
- [x] 2.2 接入 live id、`MEASURE_TOOLS`、icons、overlay-ensure

## 3. i18n 与验收

- [x] 3.1 `messages/*.json` 增加 `drawFibChannel` / `drawFairValueGap`（各 locale）
- [x] 3.2 相关 vitest + typecheck 通过

## Workflow follow-up

- 归档 `/openspec-archive-change`
- 手测：fib 组选通道三点；测量组选 FVG 两点
