# Spec Delta

## Purpose

允许用户在主图上用三点绘制斐波那契通道：基边与平行对边之间按斐波那契比例展示平行线与软色带，便于倾斜趋势的比例复盘。

## ADDED Requirements

### Requirement: Three-point fib channel drawing
系统 SHALL 提供可创建的 `fibChannel` 画线工具。用户放置三个锚点后，SHALL 以第一、二点为基边，第三点确定平行通道宽度，并在两侧边界之间绘制标准斐波那契比例的平行线。

#### Scenario: Complete channel after three points
- **WHEN** 用户依次点击基边两点与第三点完成通道
- **THEN** 图表显示两侧边界及中间 fib 比例平行线（含 0% 与 100% 边界）

#### Scenario: Soft bands between levels
- **WHEN** 通道绘制完成
- **THEN** 相邻比例线之间 SHALL 有半透明软填充，风格与既有斐波那契回撤色带一致

### Requirement: Fib channel in Fibonacci strip group
`fibChannel` SHALL 出现在斐波那契工具组目录中，且可与其它 fib 工具一样被选中创建。

#### Scenario: Pick from fib flyout
- **WHEN** 用户打开斐波那契工具组并选择斐波那契通道
- **THEN** 图表进入该工具的创建模式
