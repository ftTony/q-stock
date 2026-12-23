# Proposal

## Why

左侧「画笔与形状」把笔刷、箭头、几何混在一个飞出里，和 TradingView 信息架构不一致，也不利于继续补齐标注类工具。用户已确认按 TV 拆成三组，并补齐箭头标记 / 旋转矩形 / 路径 / 圆 / 弧线 / 曲线 / 双曲线，便于在复盘与计划标注时画区域与强调点。

## What Changes

- 将原 `brush` 组拆为三组：**笔刷**、**箭头**、**几何形状**；趋势线 / 斐波那契 / 标注 / 测量分组不变。
- 新增可创建 overlay：`arrowMarker`、`rotatedRect`、`path`、`circle`、`arc`、`curve`、`doubleCurve`（均 live，非 comingSoon）。
- 现有 `brush` / `highlighter` / `arrow` / `arrowUp` / `arrowDown` / `rect` / `ellipse` / `triangle` / `polyline` 归入对应新组，行为不变。
- 补 strip 组图标、工具图标、zh-CN（及其他已有 locale）文案。
- **非目标**：收藏星标、快捷键、旋转矩形任意角度手柄编辑 UX 的 TV 级打磨、社区脚本。

## Capabilities

### New Capabilities

- `chart-shape-drawing`: 笔刷 / 箭头 / 几何形状三类画线工具的可创建性、几何语义与分组呈现

### Modified Capabilities

- （无；`openspec/specs` 尚无已归档的 drawing toolbar 主规格；taxonomy 历史变更以本新 capability 承接形状侧行为）

## Impact

- 前端：`chart-drawing-live`、`chart-drawing-groups`、`chart-drawing-icons`、`chart-drawing-strip`（组列表驱动，通常无需大改）、`chart-shape-overlays`（或拆 sibling 控行数）、`chart-drawing-overlay-ensure`、i18n、相关 vitest
- 无服务端 / Worker / API 变更；overlay 仍懒注册，不影响小机请求路径
