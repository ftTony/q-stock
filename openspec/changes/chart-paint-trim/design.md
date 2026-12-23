# Design

## Context

见 proposal.md — Why。现状：`createLiveBarPaintCoalesce` 已做 rAF latest-wins + hidden 囤积；reset 路径有 `defaultBarSpace = 10` 但 init 未统一设；`syncCandleIndicators` 在 `use-candle-chart-init` 内与 init 同步调用。klinecharts 暴露 `setBarSpace` / layout `barSpaceLimit`。

## Goals / Non-Goals

**Goals:**

- 默认可见密度稳定（~10），最密有下限（~6）
- 可见 Tab 末根 paint ≤ ~30fps（minInterval + 既有 rAF）
- 首帧只挂 alwaysOn；用户指标下一帧再 sync

**Non-Goals:**

- 改默认指标集合 / `MAX_USER_INDICATORS`
- 砍 `MAX_BARS_*`、hidden 跳过 `quoteToLiveBar`
- wheel 交互节流、换库、拆 `candle-chart.tsx` 全文件

## Decisions

1. **密度常量集中**  
   在图表侧导出 `DEFAULT_BAR_SPACE = 10`、`MIN_BAR_SPACE = 6`（可与 reset 共用）。  
   - init：`layout.barSpaceLimit: { min: 6, max: … }`（max 保留库默认或现有宽上限）+ `setBarSpace(10)`  
   - reset：继续 `zoomAtCoordinate(default/current)` 或直接 `setBarSpace(10)`（优先与现行为一致、少闪）  
   - 备选：只 setBarSpace 不设 limit → 否（用户仍可缩到过密）

2. **coalesce 加 `minIntervalMs`**  
   扩展 `createLiveBarPaintCoalesce({ minIntervalMs?: number })`：flush 时记录 `lastFlushAt`；若距上次 < interval，改用 `setTimeout`/`rAF` 在剩余时间再 flush（仍 latest-wins）。默认 `33`。  
   - 备选：仅靠 rAF（60fps）→ 否（本变更目标）  
   - 测试：注入时钟 / raf / timeout，断言间隔内多次 push 只 apply 一次

3. **指标 defer**  
   init 内：`syncCandleIndicators(chart, alwaysOnOnlyFlags, ids)` 后 `requestAnimationFrame(() => syncCandleIndicators(chart, fullFlags, ids))`。  
   - `alwaysOnOnlyFlags`：从 catalog 推出 alwaysOn 为 true，其余 false（或空对象 + catalog alwaysOn 路径）  
   - flags 后续变更仍走现有 sync effect，不二次 defer  
   - 备选：`queueMicrotask` → 可作无 rAF 环境回落

4. **文件行数**  
   coalesce 逻辑仍留在 `live-bar-paint-coalesce.ts`；密度常量可放 `candle-chart-view-density.ts`（薄）或 actions/init 旁共享模块，避免 `candle-chart.tsx` / init 再涨。

## Risks / Trade-offs

- [末根略滞后一帧内 ~33ms] → 盘中可接受；hidden 行为不变  
- [首帧短暂无 MA] → 下一帧补上；VOL 仍在  
- [barSpaceLimit 与用户习惯冲突] → min=6 仍可看较多根；可配置常量便于回调  
- [小机] → 纯前端；无新增服务端热路径

## Migration Plan

纯前端。回滚：去掉 minInterval、init setBarSpace/limit、defer 第二帧 sync。无需数据迁移。

## Open Questions

无（A 方案参数已定：10 / 6 / 33ms）。
