# Proposal

## Why

个股图表的画线与指标入口都是「平铺开关」：画线左侧一列工具、指标顶栏几个芯片。用户要对标专业终端做**分类浏览**，并先落地趋势线分组与指标库壳，否则后续扩工具/指标会继续堆进同一条窄条，主路径更糊。

## What Changes

- 画线左侧条改为**分组入口**：第一期只做「趋势线」分组（飞出菜单选子工具）；指针/清空等保留；其它分组（斐波那契、画笔等）可占位或仅露出已有少量工具，不假装全量 TradingView。
- 趋势线分组至少覆盖现有线段/射线/直线/水平线/垂直线/平行线/价格线，并接入 KLineChart 已有但未暴露的水平/垂直射线与线段等（能落地的一并归入）。
- 指标从「几个布尔开关」升级为**分类浏览壳**：侧栏 Families（Trend / Momentum / Volatility 等）+ 列表/详情 +「加到图表」；第一期目录以现有 MA/EMA/BOLL/RSI/MACD（及易接的内置如 VOL/KDJ/SAR）为主，不建社区脚本超市。
- 顶栏可保留常用快捷芯片；「更多 / 指标库」打开浏览壳。
- 文案中性，不荐股；不引入「Bring a script」、第三方脚本市场。

## Capabilities

### New Capabilities

- `chart-drawing-toolbar`: 画线工具的分组条、趋势线子菜单与选用行为（含清空/指针）。
- `chart-indicator-library`: 指标分类目录、浏览壳 UI、收藏可选、加到图表与现有开关状态同步。

### Modified Capabilities

- （无）`openspec/specs/` 尚无已生效能力可改；本变更以新能力落地。

## Impact

- 前端：`candle-chart-overlays.tsx`、`chart-drawing-icons.tsx`、`candle-chart.tsx`（createOverlay）、`symbol-chart-indicator-strip.tsx`、`candle-chart-indicators.ts`、`candle-chart-settings.ts`、相关 i18n。
- 可能新增 sibling：`chart-drawing-groups.ts`、`chart-drawing-flyout.tsx`、`chart-indicator-catalog.ts`、`chart-indicator-library-panel.tsx`（守 500 行）。
- 无 FastAPI / Worker / DB 变更；纯客户端 KLineChart Overlay/Indicator。
- 小机：目录为静态元数据；勿在请求路径拉全量脚本包；同时挂载指标数量保持封顶（沿用现有 pane 习惯）。
- 明确非目标（本期）：选中画线浮动样式条（色/粗细/锁）、报警、模板收藏、社区脚本、SMC 自研指标、测距自研 Overlay。
