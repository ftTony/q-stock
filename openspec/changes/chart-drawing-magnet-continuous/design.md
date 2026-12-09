# Design

## Context

- 画线创建集中在 `createUserDrawingOverlay`（`chart-user-drawing.ts`），经 `chart.createOverlay({ name, … })`。
- KLineCharts 已支持 `mode: 'normal' | 'weak_magnet' | 'strong_magnet'` 与 `modeSensitivity`；brush/highlighter 的 `drawingMode: 'continuous'` 是自由笔路径，**与本变更「连续作画」开关不是同一概念**。
- 画线条 UI：`chart-drawing-strip.tsx`；偏好：`candle-chart-settings` + localStorage。

## Goals / Non-Goals

**Goals**

- 磁吸：创建 overlay 时传入 mode；条上可切换；偏好持久化。
- 连续：`onDrawEnd` 后若开关开着且当前工具仍是该 live tool，再调一次 `createUserDrawingOverlay`。
- 默认不打扰：连续默认关；磁吸默认关或弱磁吸二选一（见 Decision）。

**Non-Goals**

- 跨周期复现、云同步、测量尺、持仓框、Pitchfork。
- 改指标库 / 图表形态。
- 强磁吸多档复杂 UI（若要强/弱，用一次点击循环或二级菜单，避免堆按钮）。

## Decisions

1. **磁吸档位**：第一刀用两态即可——`off`（normal）与 `on`（`weak_magnet`，`modeSensitivity: 8` 与官方示例对齐）。强磁吸可后续加长按/循环，本变更不强制。
2. **连续实现**：在 `onDrawEnd`（及等价完成路径）里 `queueMicrotask` / `requestAnimationFrame` 再 `createUserDrawingOverlay`，避免与当前 selection/annotate 回调重入打架；若 annotate 打开行内输入，**仍可**再开下一笔（与富途一致），或 annotate 时暂停连续——**选定：文字类工具完成并打开编辑时暂停自动再开**，避免两个输入焦点；线段类正常连续。
3. **设置键**：`drawingMagnet: boolean`、`drawingContinuous: boolean` 写入 `ChartUiSettings`（与 `showDrawingTools` 同桶）。
4. **条上控件**：指针下方或清线上方放两个幽灵图标按钮（磁铁 / 连环），`aria-pressed`；不进右键菜单（与「收起画线」精简一致）。
5. **文件行数**：若 `chart-drawing-strip.tsx` 将超 500，抽出 `chart-drawing-mode-toggles.tsx`。

## Risks / Trade-offs

- **连续 + 样式条**：画完弹出样式条时立刻再开下一笔，可能抢焦点——用 microtask 顺序：先 onSelect，再决定是否 restart；指针工具强制停。
- **换工具**：用户从 flyout 换工具时，连续应对**新**工具生效，不残留旧 create 回调——以 React state `drawingTool` + ref 为准，restart 读最新 ref。
- **小机**：无新增网络；仅多一次 createOverlay，可接受。

## Migration

- 旧 localStorage 无新键 → 默认 `false`/`false`，行为与今日一致。

## Open Questions

- 无阻塞问题；实现前若产品坚持默认弱磁吸开，改 DEFAULTS 即可。
