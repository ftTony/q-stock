# Spec Delta

## Purpose

约束个股页实时报价驱动的图表末根绘制频率，并在后台 Tab 降低深度 REST 轮询，减轻主线程与小机持续负载。

## ADDED Requirements

### Requirement: Live last-bar paints coalesce per frame
开启 live tick 的主图在可见 Tab 下，同一动画帧内对末根的多次报价更新 SHALL 合并为至多一次 canvas 绘制（latest-wins）。

#### Scenario: Burst quotes in one frame
- **WHEN** 可见文档在同一帧内收到多笔有效报价 tick
- **THEN** 系统至多向图表引擎提交一次末根更新，且内容为最后一笔有效合并结果

### Requirement: Hidden tab defers chart last-bar paint
`document` 处于 hidden 时，系统 SHALL NOT 将排队中的末根更新 flush 到图表引擎；恢复可见后 SHALL 将保留的 pending 末根更新 flush 一次（若有）。

#### Scenario: Tab hidden then visible
- **WHEN** 文档变为 hidden 期间仍有报价 tick，随后重新变为 visible
- **THEN** hidden 期间无图表末根 paint；visible 后若有 pending 则恰好补绘一次

### Requirement: Hidden tab slows depth REST polling
行情深度/分笔 REST 回落轮询在文档 hidden 时 SHALL 使用不少于 60 秒的间隔；恢复可见后 SHALL 恢复既有前台轮询策略。

#### Scenario: Market rail open in background
- **WHEN** 用户打开行情轨后将浏览器 Tab 置于后台且走 REST 回落
- **THEN** 深度/分笔 REST 请求间隔不少于 60 秒，而非前台的数秒级回落间隔
