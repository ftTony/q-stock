# Proposal

## Why

画线条已有 31 种工具，但落点仍靠手点、画完即退回指针，和富途/Webull「磁吸 + 连续作画」体验差一截。这两项库已支持、改动面小，应作为画线体验第一刀先落地；跨周期/云同步与测量尺另立变更。

## What Changes

- 画线条增加 **磁吸** 开关（弱/强或开/关，默认关或弱磁吸——见 design）
- 画线条增加 **连续画线** 开关：同一工具画完后自动再开一笔，直到用户点指针或关连续
- `createUserDrawingOverlay` 创建时传入 KLineCharts `mode`（及灵敏度）
- 偏好写入本地图表设置（与 `showDrawingTools` 同类），刷新后保留
- 文案 / 帮助摘要补一行（Shift+/ 或画线 PRD 短注）
- **不**做：跨周期复现、画线云同步、测量尺 / 持仓框 / Pitchfork（后续变更）

## Capabilities

### New Capabilities

- `chart-drawing-interaction`: 画线交互模式——磁吸吸附 OHLC、连续作画（画完同工具再开）

### Modified Capabilities

- （无；`openspec/specs` 尚无归档的 drawing 主规格；taxonomy 变更已 complete，本变更以新 capability 承接交互行为）

## Impact

- 前端：`chart-user-drawing.ts`、`chart-drawing-strip.tsx`（或 sibling 控件）、`candle-chart-settings`、i18n、少量测试
- 无 FastAPI / Worker / 新 API
- 小机：仅本地开关与 overlay 创建参数，无额外请求
