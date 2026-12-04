# Design

## Context

See `proposal.md` — Why。现状要点：

- 计划空态已有模板列表 +「适用」(`symbol-plan-panel`)，但缺「推荐第一步」强调与更短文案闭环。
- 复盘空态已有 `reviewGoPlan` 链，需核对全端一致与文案是否像「下一步」。
- 布局/画线/快捷键能力已存在（`Shift+L` / `Shift+D` / `Shift+/`），但顶栏几乎不可发现。
- 图表默认 `ma: true`，其余多为 false（`candle-chart-settings`）；工具条仍并排展示全部次级键，视觉密度偏高。
- H5 已有 `SymbolMobileTradeBar`、计划抽屉与 `?guide=` 打开计划；需保证图表段上入口可见且空态与桌面同语义。

约束：小机无新请求风暴；`src/**/*.{ts,tsx}` &lt;500 行；`qt-*` / `aw-*`；中性文案。

## Goals / Non-Goals

**Goals:**

- 用现有模板/复制/绑定 API 完成「一条示例」最短路径，不新开策略引擎。
- 桌面顶栏增加轻量「能力条」：布局、画线、快捷键（键位用 `formatChordLabel` + 有效 keymap）。
- 工具条次级指标默认折叠到「更多」，展开状态可本地记忆。
**Non-Goals:**

- **H5 主路径专项（本轮延期）**：不改 mobile trade bar / segment / drawer 专属逻辑。
- 新布局模式、coachmark 多步导览、服务端新表。
- 改变默认 `layoutMode`（仍 side）。
- H5 复刻桌面三栏或堆叠底栏全集。

## Decisions

### 1. 可发现性放在桌面顶栏右侧动作区

- **选**：在 `SymbolWorkbenchTopbar` 搜索左侧增加幽灵图标+键位：布局切换、画线、快捷键。
- **备选**：塞进报价条中间 — 与堆叠关键行情争位，否决。
- **备选**：仅首次 toast — 可发现性差，否决。
- 画线读写复用 `readChartUiSettings` / `writeChartUiSettings` + `notifyChartSettingsChanged`；布局调用已有 `onLayoutModeChange`。

### 2. 次级指标「更多」折叠，而非改 DEFAULT 再激怒熟手

- **选**：主条只留 primary（现有 `PRIMARY_INDICATORS`）；其余进 overflow；`localStorage` 记 `indicatorsExpanded`（或并入 chart UI settings 一字段）。
- **备选**：改默认 flags 关掉 MACD 等 — 当前默认已大多为 false，密度主要来自按钮并列，故折叠优先。
- 若某次级已 `flags[k]=true`，折叠时仍在主条显示 active 芯片，避免「开了找不到」。

### 3. 示例闭环 = 置顶第一模板 + 强化 CTA，复用 `copyTemplate`

- **选**：templates[0]（或标记 `isSample` 若 API 已有）作为「推荐第一步」；适用成功后走现有 bind。
- **备选**：硬编码内置规则 JSON — 增加维护与合规风险，仅当 templates 为空时再链到策略实验室（spec 已要求）。
- 文案：新增 `planSampleNext` / `planSampleApply` 等 i18n，禁买卖指令。

### 4. H5 主路径 — 延期

- 用户确认后续再处理；本轮不实现 `symbol-h5-main-path` 需求。
- 计划面板若桌面/H5 共用，空态文案会顺带出现在 H5，但不作为本轮验收项。

### 5. 文件拆分

- 顶栏能力条 → `symbol-workbench-capability-strip.tsx`（或 topbar sibling），避免 topbar 超 500。
- 指标 overflow → chart-section sibling（如 `symbol-chart-indicator-overflow.tsx`）。

## Risks / Trade-offs

- [顶栏更挤] → 幽灵图标 + 窄键位；凭证跑马灯可见时优先保搜索与设置。
- [熟手找不到次级指标] → overflow 标注「更多」；已开启的仍钉在主条。
- [无模板可适用] → 实验室链接兜底，不假装成功。
- [H5 误触下单] → 保持现有确认流；指数继续隐藏。

## Migration Plan

- 纯前端偏好字段向后兼容；缺字段按新默认。
- 回滚：去掉能力条/overflow/文案即可，无 DB migration。

## Open Questions

- 示例模板是否需要运营侧固定 ID；若无则稳定取列表第一项并在注释标明。
