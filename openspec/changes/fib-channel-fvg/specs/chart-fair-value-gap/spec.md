# Spec Delta

## Purpose

允许用户在主图上手动标注公允价值缺口（FVG）矩形区，作为中性复盘标记，不自动扫描行情、不贴情绪标签。

## ADDED Requirements

### Requirement: Two-point FVG zone
系统 SHALL 提供可创建的 `fairValueGap` 画线工具。用户用两点定义轴对齐矩形后，SHALL 显示软填充区域与中性「FVG」文字标签。

#### Scenario: Draw FVG rectangle
- **WHEN** 用户完成两点创建
- **THEN** 可见区出现软填充矩形与「FVG」标签

#### Scenario: Neutral styling
- **WHEN** FVG 区域已绘制
- **THEN** 文案与默认样式不暗示多空方向或荐股含义（可用主题中性色；用户仍可改描边色）

### Requirement: FVG listed under measure tools
`fairValueGap` SHALL 出现在测量/区间类工具目录中，便于与区间框、标尺一并用于复盘。

#### Scenario: Pick from measure flyout
- **WHEN** 用户打开测量工具组并选择公允价值缺口
- **THEN** 图表进入该工具的创建模式
