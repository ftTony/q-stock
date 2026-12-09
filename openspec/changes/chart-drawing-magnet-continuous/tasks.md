# Tasks

## 1. Settings + createOverlay wiring

- [x] 1.1 在 `ChartUiSettings` 增加 `drawingMagnet` / `drawingContinuous`（默认 `false`），读写与测试覆盖 parse 缺省 → 验证 settings 单测通过
- [x] 1.2 `createUserDrawingOverlay` 接受 magnet 选项并传入 `mode` / `modeSensitivity`；单测断言 createOverlay 参数 → 验证 drawing 单测通过

## 2. Continuous restart

- [x] 2.1 实现「画完同工具再开」：非 annotate 在 `onDrawEnd` 后 restart；annotate 打开编辑时不 restart；指针/关连续/关画线条停止 → 验证单测（mock createOverlay 调用次数）通过
- [x] 2.2 将 magnet/continuous 状态接入 `candle-chart` / drawing chrome（ref 读最新工具与开关）→ 验证手动：线段连续两笔、点指针后不再开

## 3. Strip UI + i18n

- [x] 3.1 画线条增加磁吸 / 连续幽灵按钮（`aria-pressed`）；必要时拆 `chart-drawing-mode-toggles.tsx` 保文件 &lt;500 行 → 验证条上可切换且偏好刷新仍在
- [x] 3.2 补 `zh-CN` / `en`（及其它 locale）文案；PRD `symbol-workbench-chart-tools.md` 入口表加一行 → 验证文案键存在、帮助或 PRD 已更新

## 4. Integration check

- [x] 4.1 跑相关 vitest（drawing / settings）+ 目视：弱磁吸贴 OHLC、连续画两根水平线、关画线条无残留 auto-create → 验证测试绿且无回归清线/样式条

## Workflow follow-up

- 用户确认本变更后走 write-plan → executing-plans（或 apply）
- 后续独立变更：本地持久 + 跨周期；测量尺；云同步
