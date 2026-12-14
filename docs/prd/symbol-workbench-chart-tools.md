# PRD：个股工作台 · 画线工具与指标

| 项 | 内容 |
|---|---|
| 产品 | 钱力股 / Q-Stock |
| 范围 | `/symbol/[assetType]/[symbol]` 主图（KLineCharts）画线条 + 指标库 |
| 状态 | **已落地**（画线四组 / 样式条 / 指标库 / 收藏云同步 / 自定义脚本 v1） |
| 相关 | [个股交易台 UI](./symbol-trading-ui.md) · [图表形态](./symbol-chart-types.md) · [金融图表技术](../financial-chart-tech.md) · OpenSpec `chart-tool-taxonomy` / `custom-chart-indicators` |

---

## 1. 目标与原则

个股工作台主图上的画线与指标，只服务 **冷静看盘 → 对照计划 → 模拟复盘**，不做成全能券商终端或量化 IDE。

**目标**

- 用户能在主图上快速画出趋势/价位/标注，并改颜色、线宽、填充。
- 用户能从指标库开关常用指标；收藏可跨端同步（登录后）。
- 能力可发现：顶栏能力条可开关画线；快捷键帮助里有摘要。

**非目标**

- 不全量复刻 TradingView 画线/脚本市场。
- 不在图上「一点市价下单」。
- 自定义指标不做成自由量化 IDE（仅固定 helper API + 客户端执行）。
- 不荐股、不给情绪诊断标签。

---

## 2. 入口与信息架构

```text
QuoteBar / 能力条
  ├─ 画线开关（showDrawingTools）→ 图左侧 Drawing Strip
  ├─ 「指标」→ Indicator Library 面板
  └─ Shift+/ 快捷键帮助 → 画线与指标摘要

主图选中图形
  └─ 浮动样式条（可拖）→ 描边 / 填充 / 字号 / 锁定 / 删除 / 改文字
```

| 入口 | 行为 |
|---|---|
| 顶栏画线按钮 | 切换 `showDrawingTools`；打开时预取画线条 chunk |
| 快捷键 `toggleDrawingTools` | 与顶栏同一开关（Shift+/ 帮助可见） |
| 画线条 · 磁吸 / 连续 | 弱磁吸贴 OHLC；连续=画完同工具再开（标注编辑时不连开）；偏好 `drawingMagnet` / `drawingContinuous` |
| 画线条分组 | 趋势线 / 斐波那契 / 画笔形状 / 文字标注 |
| 指标芯片 / 库 | 开关指标；库内分类、搜索、收藏、自定义 |
| 选中 overlay | 弹出样式条；标注类可改字 |
| 右键菜单 | **不**再放显隐画线（与能力条/快捷键重复）；保留移除画线/指标、设置 |

---

## 3. 画线工具（详）

实现目录：`chart-drawing-groups.ts`（目录）· `chart-drawing-live.ts`（可创建 id）· `chart-user-drawing.ts` / `chart-drawing-styles.ts`（样式）· `chart-annotate-*`（标注 figure）。

### 3.1 趋势线组

| 工具 | overlay id | 说明 |
|---|---|---|
| 线段 | `segment` | 两点线段 |
| 射线 | `rayLine` | 单向延伸 |
| 直线 | `straightLine` | 双向延伸 |
| 水平直线 / 射线 / 线段 | `horizontal*` | 定水平价 |
| 垂直直线 / 射线 / 线段 | `vertical*` | 定时间轴 |
| 平行线 | `parallelStraightLine` | 通道辅助 |
| 价格线 | `priceLine` | 水平价位强调 |
| 价格通道 | `priceChannelLine` | 通道 |

### 3.2 斐波那契组

| 工具 | id | 说明 |
|---|---|---|
| 回调 | `fibonacciLine` | 经典回调 |
| 扩展 | `fibExtension` | 扩展位 |
| 扇形 | `fibFan` | 扇形 |
| 时区 | `fibTimezone` | 时间分割 |

### 3.3 画笔 / 形状组

| 工具 | id | 说明 |
|---|---|---|
| 画笔 | `brush` | 自由笔迹 |
| 矩形 / 椭圆 / 三角 / 折线 | `rect` / `ellipse` / `triangle` / `polyline` | 区域与路径 |
| 箭头 / 上箭 / 下箭 | `arrow` / `arrowUp` / `arrowDown` | 方向标注 |
| 荧光笔 | `highlighter` | 半透明加粗笔迹 |

### 3.4 文字标注组（精简六件）

| 工具 | id | 背景 | 样式条 |
|---|---|---|---|
| 文字 | `simpleAnnotation` | **无底**（纯墨水） | 颜色 / 字号；无填充 |
| 价格标签 | `simpleTag` | 价签芯片 | 颜色等 |
| 标注气泡 | `callout` | 有填充 | **描边 + 填充** |
| 便签 | `note` | 有填充 | 描边 + 填充 |
| 路标 | `signpost` | 有填充 | 描边 + 填充 |
| 交易钉 | `tradeLog` | 有填充 | 描边 + 填充 |

### 3.5 测量组

| 工具 | id | 说明 |
|---|---|---|
| 日期与价格范围 | `datePriceRange` | 两点框；标注 Δ价 / Δ% / 跨度天数 |
| 锚定 VWAP | `anchoredVwap` | 一点锚；从锚点起 cumulative typical×vol VWAP 至最新 bar |

**本组非目标（不做）：** 多空头寸 / 头寸预测 / 幽灵 K / Bars Pattern / 扇形 Projection / 固定或锚定成交量分布（Volume Profile）。

交互要点：

1. 点选工具 → 在图上按点数完成 → 文字类打开行内输入。
2. 再选 / 双击可改字；样式条可「改文字」。
3. 样式条可拖动；字号点击不抢输入焦点（blur 抑制）。
4. 纯文字强制透明底；卡片类改填充写到 `rect.color`，figure 经 palette 重绘。
5. 描边/填充色板为 **点击入口再弹层**，避免工具条过长。

### 3.6 样式条能力

- 描边色、（有底时）填充色、线宽、实线/虚线、字号  
- 锁定 / 解锁、删除  
- 文案键：`drawStyle*`（`messages/*/symbol`）

---

## 4. 指标（详）

实现目录：`chart-indicator-catalog*` · `chart-indicator-library-*` · `candle-chart-indicators.ts` · 自定义：`chart-user-indicator-*` · 云同步：`/api/v1/user/chart-prefs`、`/api/v1/user/chart-indicators`。

### 4.1 指标库

- **分类**：趋势 / 动量 / 波动 / 成交量（`INDICATOR_FAMILIES`）。
- **操作**：加到图 / 从图表移除；默认开启项（如 VOL）不可关。
- **上限**：用户可同时打开的非 alwaysOn 指标有软顶（`MAX_USER_INDICATORS`）。
- **收藏**：本地缓存 + 登录后 LWW 同步 `chartPrefs.indicatorFavorites`。
- **即将上线**：`comingSoon` 仅目录展示，不可加图。
- **详情**：作用 / 计算方式（i18n `indicatorPurpose*` / `indicatorCalc*`）。

### 4.2 自定义指标（v1）

- 用户脚本存源码；**客户端**用固定 helper API 计算，不在服务端跑策略。
- 语言：`ts` 为主；`py` 可存档，v1 不执行。
- 窗格：主图叠层 `candle` 或副图 `separate`。
- 数量 / 源码长度有 cap（`MAX_USER_CHART_INDICATORS` 等）。
- 云端 CRUD：FastAPI `user/chart-indicators`（本分支不用 Next BFF）。

### 4.3 与看盘闭环的关系

指标与画线用于 **读价、标计划价位、复盘对照**；结论仍落在右栏「计划 → 下单 → 复盘」，AI 不因某指标给买卖指令。

---

## 5. 性能与小机约束

| 项 | 做法 |
|---|---|
| 首屏 | 画线条 / 库 / 样式条 `dynamic` + hover/idle 预取 |
| K 线 API | 主请求 `indicators=0`（图端本地算指标） |
| 图表启动 | `klinecharts` 与自定义指标注册并行 import |
| 1GB 机 | 列表 take 上限；收藏/脚本条数有界 |

详见 [symbol-page-performance.md](../symbol-page-performance.md)。

---

## 6. 验收清单

- [ ] 能力条打开画线后出现左侧条；四组工具可创建。
- [ ] 纯文字无蓝底芯片；便签/标注可改填充色。
- [ ] 样式条可拖、可删、可锁；字号不打断输入。
- [ ] 指标库可开关；收藏登录后可拉取。
- [ ] Shift+/ 帮助含「画线与指标」摘要；说明抽屉含同摘要。
- [ ] 未登录时云同步失败不炸 UI（本地仍可用）。

---

## 7. 文案与帮助落点

| 落点 | 内容 |
|---|---|
| 本 PRD | 产品/研发详版 |
| `shortcuts.chartTools*` | Shift+/ 帮助 + 说明抽屉共用摘要（`SymbolChartToolsHelp`） |
| `symbol` 下 `draw*` / `indicatorLibrary*` | 控件标签 |

语气：中性、可操作步骤；不写荐股话术。
