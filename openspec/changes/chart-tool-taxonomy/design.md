# Design

## Context

See `proposal.md` for motivation. Today:

- 画线条：`CandleChartOverlays` 平铺 `DRAWING_TOOLS`，`startDrawing` → `createOverlay({ name, groupId })`。
- 指标：`IndicatorFlags` 五布尔 + 强制 VOL；`SymbolChartIndicatorStrip` 主芯片 +「更多」菜单，无家族/详情。
- 引擎：klinecharts v10 内置趋势线变体（含 horizontal/vertical ray/segment、priceChannelLine）与 MA/EMA/BOLL/RSI/MACD/VOL/KDJ/SAR 等；无社区脚本模型。

约束：App `qt-*` / 直角；浮层 portal；单文件 &lt;500 行；1GB 小机、无请求路径拉脚本包；产品「不堆指标超市」。

## Goals / Non-Goals

**Goals:**

- 左侧画线条信息架构改为分组；第一期趋势线飞出菜单可选用全部落地子工具。
- 指标分类浏览壳（家族侧栏 + 列表 + 详情 + 加到图表），与现有 flags 同源。
- 静态 catalog 元数据可扩展，后续加组/加指标不改壳。

**Non-Goals:**

- 选中画线浮动样式条（色/粗细/锁/删单条）、画线报警、模板。
- 社区脚本、Discover 运营流、Ask Quant、SMC 自研指标。
- 自研矩形/测距等非引擎内置 Overlay。

## Decisions

### 1. 画线：分组元数据 + 飞出，而非重写引擎

- **选**：`chart-drawing-groups.ts` 声明 `trend` 子工具 id（对齐 klinecharts `name`）；strip 渲染指针、趋势线组钮、其它仍直出的工具（fib/brush）、清空。
- **备选**：整条改成 TV 多组空壳 → 拒（空菜单）。
- 飞出：`fixed`/portal，避免被 canvas 挡住；选中后关闭飞出并 `createOverlay`。
- 扩展 DrawingTool 联合类型纳入 horizontalRayLine 等；图标复用或轻量变体。

### 2. 指标：catalog 驱动 flags，壳替换「更多」平铺

- **选**：`chart-indicator-catalog.ts` 静态条目 `{ id, family, engineName, pane, calcParams?, descriptionKey }`；库内开关映射到扩展后的 `IndicatorFlags`（或 `Record<string, boolean>` + 迁移）。
- **备选**：仅改文案分类、仍无详情壳 → 不满足「分类浏览壳」。
- UI：`chart-indicator-library-panel.tsx` 侧栏 Families + 列表 + 详情；入口替换/增强 indicator strip 的「更多」。
- 第一期 families 填：Trend(MA/EMA/SAR)、Momentum(RSI/MACD/KDJ)、Volatility(BOLL)、Volume(VOL 说明可只读默认开)。Structure 可空态。
- 并发上限：建议用户可选指标 ≤ 8（不含默认 VOL）；超限 toast/文案拦截。

### 3. 状态持久化

- 画线选用：会话内即可；不新增 localStorage。
- 指标 flags：继续 `readChartUiSettings` / `writeChartUiSettings`；新 key 缺省 false，旧五键兼容。
- 收藏：可选 `localStorage` 有界列表（≤ 32 id）。

### 4. 文件拆分

| 现有 | 动作 |
|---|---|
| `candle-chart-overlays.tsx` | 变薄：画线条抽到 `chart-drawing-strip.tsx` |
| `symbol-chart-indicator-strip.tsx` | 开库入口；库面板 sibling |
| `candle-chart-indicators.ts` | 按 catalog 泛化 sync |
| `chart-drawing-icons.tsx` | 补组图标 / 新工具图标 |

### 5. 小机

- 纯客户端静态数据；无 Worker。
- 指标 create/remove 仍走图表实例；禁止一次挂载 catalog 全量。

## Risks / Trade-offs

- [飞出被 K 线盖住] → portal + 足够 z-index，对齐图表其它菜单。
- [flags 结构膨胀] → catalog id 白名单 + 显式 sync 表，避免任意字符串打爆 pane。
- [用户期望 TV 全部分组] → 规格禁止空组；未做组不显示。
- [VOL 一直存在 vs 库内可关] → 第一期 VOL 保持默认开、库内可说明「成交量副图默认开启」；若可关需确认空图副轴——实现时默认保持现状不可关，catalog 标注 `alwaysOn`。

## Migration Plan

- 纯前端；无 DB migration。
- 旧 settings JSON 缺新字段时按 false；已知五键行为不变。
- 回滚：恢复平铺 strip / 旧更多菜单即可。

## Open Questions

- Structure 家族第一期是否完全隐藏空家族，还是显示空态——实现默认**隐藏空家族**，避免「很复杂但没货」观感。
