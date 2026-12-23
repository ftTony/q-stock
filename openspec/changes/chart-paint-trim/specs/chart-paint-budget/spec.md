# Spec Delta

## Purpose

约束个股主图的绘制预算：控制默认可视蜡烛密度、实时末根绘制帧率，并推迟非 alwaysOn 指标的首帧挂载，减轻主线程与弱设备负载。

## ADDED Requirements

### Requirement: Default and minimum bar spacing
主图在初始化完成以及用户触发视口重置后，SHALL 将蜡烛间距设为默认密度（约 10px bar space）。系统 SHALL 限制用户可缩放的最小 bar space（约 6px），防止同屏蜡烛过密导致持续全量重绘过重。

#### Scenario: Fresh chart init uses default density
- **WHEN** 主图完成引擎 init 并准备展示历史 K 线
- **THEN** 可见区蜡烛间距为默认密度（约 10px），而非库默认可能更密的取值

#### Scenario: Viewport reset restores default density
- **WHEN** 用户触发图表视口重置（回到默认缩放）
- **THEN** 蜡烛间距恢复为默认密度（约 10px）

#### Scenario: Zoom-out cannot go denser than the floor
- **WHEN** 用户持续缩小 K 线试图显示更多蜡烛
- **THEN** bar space 不低于最小限制（约 6px）

### Requirement: Live last-bar paint rate is capped
开启 live tick 的主图在文档可见时，末根更新 SHALL 在 latest-wins 合并之外，额外遵守最小提交间隔（约 33ms，约 30fps）。同一间隔内的多次报价 SHALL 只提交最后一次合并结果。文档 hidden 时 SHALL NOT flush；恢复可见后若有 pending SHALL 补绘一次。

#### Scenario: High-frequency ticks while visible
- **WHEN** 可见文档在短于最小间隔内连续收到多笔有效报价 tick
- **THEN** 图表引擎在该间隔内至多收到一次末根更新，内容为间隔内最后一笔有效结果

#### Scenario: Hidden then visible still deferred
- **WHEN** 文档 hidden 期间有报价 tick，随后变为 visible
- **THEN** hidden 期间无末根 paint；visible 后若有 pending 则补绘一次

### Requirement: Non-alwaysOn indicators defer past first paint
主图引擎 init 后，第一轮指标同步 SHALL 仅确保 alwaysOn 指标（如 VOL）就位。用户开关类指标 SHALL 在随后的动画帧（或等价下一微任务调度）再同步，不得阻塞首帧 K 线出现。

#### Scenario: First paint before user indicators
- **WHEN** 用户打开个股主图且 prefs 中已开启 MA 等用户指标
- **THEN** 首帧可见区先出现 K 线与 alwaysOn 指标；用户指标在下一帧内出现，而不是与 init 同步阻塞

#### Scenario: Existing alwaysOn still immediate
- **WHEN** 主图 init 完成
- **THEN** alwaysOn 指标在首轮同步即存在，不因 defer 策略被推迟
