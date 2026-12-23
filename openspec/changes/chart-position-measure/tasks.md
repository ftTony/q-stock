# Tasks

## 1. 持仓框纯函数与注册（TDD）

- [x] 1.1 新增 `chart-position-overlays.ts`：实现 `computePositionSummary(entry, stop, target, side)`（R:R / 非法几何 → 无假比例），并写单测覆盖多头、空头、重合价位
- [x] 1.2 实现 `buildLongPositionFigures` / `buildShortPositionFigures`（三点水平线 + 风险/收益区 + 摘要标签），单测断言关键 figure 类型与标签文案片段
- [x] 1.3 `ensurePositionOverlays` 幂等注册 `longPosition` / `shortPosition`；单测验证只注册一次

## 2. 测量根数与测量尺（TDD）

- [x] 2.1 抽出或扩展纯函数：由两端 timestamp + candles 计算 inclusive bar count；单测覆盖命中、缺失、乱序时间戳
- [x] 2.2 更新 `datePriceRange` 标签以包含根数（不可用时降级）；扩展现有 `chart-measure-overlays` 测试
- [x] 2.3 注册 `measureRuler` overlay（两点 + Δ价/Δ%/根数标签）；单测覆盖 figures 与 ensure 幂等

## 3. 工具条接线（前端）

- [x] 3.1 将 `longPosition` / `shortPosition` / `measureRuler` 加入 `LiveDrawingToolId`、`MEASURE_TOOLS`、`ensureOverlaysForDrawingTool` 分支；更新 groups / overlay-ensure 测试
- [x] 3.2 补图标（`chart-drawing-icons`）与 zh-CN（及其他已有 locale）文案键；flyout 可见三工具且无 `comingSoon`
- [x] 3.3 确认磁吸/连续/清线路径对新工具生效（沿用现有 create/clear；必要时补一条 interaction 或 user-drawing 冒烟测）

## 4. 验证

- [x] 4.1 跑相关 vitest（position / measure / groups / overlay-ensure）；确认触及文件均低于 500 行
- [ ] 4.2 手工：个股图测量组画出多头/空头框与测量尺，核对 R:R、涨跌色、清线；`datePriceRange` 标签含根数

## Workflow follow-up

- 用户确认后走 `openspec-write-plan` → `openspec-executing-plans`（或显式 apply）
- 实现完成后归档并视需要 sync 进 `openspec/specs/`
