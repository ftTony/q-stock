# Tasks

## 1. Live 末根帧率上限

- [x] 1.1 扩展 `createLiveBarPaintCoalesce`：支持 `minIntervalMs`（默认 33），在 rAF latest-wins 之上保证两次 apply 间隔；注入时钟/`setTimeout` 可测；用单元测试覆盖「间隔内多次 push 只 apply 一次」与既有 hidden/cancel 行为仍通过
- [x] 1.2 `use-candle-chart-live-ticks` 创建 coalesce 时传入 `minIntervalMs: 33`；跑 `live-bar-paint-coalesce.test.ts` 通过

## 2. 可见 K 线密度

- [x] 2.1 新增薄模块（如 `candle-chart-view-density.ts`）导出 `DEFAULT_BAR_SPACE=10`、`MIN_BAR_SPACE=6` 与 `chartLayoutWithBarSpaceLimit(...)`；单测断言 layout 含 `barSpaceLimit.min`
- [x] 2.2 `use-candle-chart-init`：init options 合并 barSpaceLimit（含非 fillParent）；init 成功后 `setBarSpace(DEFAULT_BAR_SPACE)`；`use-candle-chart-actions` reset 复用同一常量

## 3. 指标首帧 defer

- [x] 3.1 抽出「仅 alwaysOn flags」辅助（或 sync 支持 `phase: "alwaysOn" | "full"`）；init 首轮只 sync alwaysOn，`requestAnimationFrame`（无则 microtask）再 sync 全量 flags；用小单测或 init 侧可测 helper 验证两阶段调用顺序
- [x] 3.2 确认 flags 后续变更仍走现有 sync effect、不二次无意义 defer

## 4. 文档与验收

- [x] 4.1 更新 `docs/symbol-page-performance.md` §7/相关条目，标明本切片已做项
- [x] 4.2 跑相关 vitest + `tsc --noEmit` 无新增错误

## Workflow follow-up

- 实现完成后按需 `/openspec-archive-change`
- 可选：浏览器手测缩放下限、盘中末根流畅度、进页首帧 MA 是否下一帧出现
