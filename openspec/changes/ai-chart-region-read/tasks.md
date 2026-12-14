# Tasks

## 1. Region math (TDD)

- [x] 1.1 新增 `chart-region-select.ts`：像素/点 → `{ fromMs, toMs, barCount }`（空/倒置区间拒绝），并加 vitest 覆盖边界用例
- [x] 1.2 扩展 `buildCandleFeaturesFromBars` / `fetchCandleFeatures` 支持可选时间窗；宽区间仍遵守 recentBars 上限；单测断言切片与 cap

## 2. Chart select UX

- [x] 2.1 图表框选层（拖拽矩形 + Escape/取消）；进入时暂停画线 createOverlay；验证桌面拖拽可确认区间
- [x] 2.2 个股 shell 把框选结果回写 Ask session（`pendingChartRegion`）；验证 Ask 打开时能收到区间

## 3. Ask composer + API

- [x] 3.1 Ask 底栏加框选按钮与区间芯片（清除/据此读图）；i18n 中性文案；无图表时冷静空态
- [x] 3.2 `chart-read` / `read_chart` 接受可选 `fromMs`/`toMs`；带区请求走切片 features；无区路径行为不变（单测或路由级断言）

## 4. Integration check

- [x] 4.1 手动：框选 → 芯片 → 提问/读图引用该区间；取消后文本 Ask 与现网一致；相关 vitest 全绿

## Workflow follow-up

- 实现前可用 `/openspec-write-plan` 再 `/openspec-executing-plans`（TDD + subagent）。
- 验收通过后 `/openspec-archive-change`。
