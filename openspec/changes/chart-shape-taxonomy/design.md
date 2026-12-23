# Design

## Context

See `proposal.md` — Why。现状：

- 画线条分组在 `chart-drawing-groups.ts`：`trend` / `fib` / `brush`(混装) / `annotate` / `measure`。
- 形状 overlay 在 `chart-shape-overlays.ts`（`ensureShapeOverlays` + `build*Figures`）；`chart-drawing-overlay-ensure` 按 tool 懒加载。
- klinecharts 有 `arc` figure；无现成 rotatedRect / path / curve 模板，需自定义 `createPointFigures`。
- 约束：单文件 &lt;500 行；App `qt-*`；浮层 portal 已有；小机仅客户端注册、无服务端负载。

## Goals / Non-Goals

**Goals:**

- Strip 组顺序：`trend` → `fib` → `brush` → `arrow` → `shape` → `annotate` → `measure`。
- 七个新工具可创建、可清、参与磁吸/连续（与现有 shape 一致）。
- 文件行数可控：几何 builders 可抽到 `chart-shape-geometry.ts`（或同类 sibling）。

**Non-Goals:**

- TV 级编辑手柄（旋转矩形中途改角度的多手柄）、收藏星、快捷键。
- 改变趋势线 / fib / 标注 / 测量语义。

## Decisions

### 1. 分组元数据（方案 A）

| 组 id | 工具 |
|---|---|
| `brush` | `brush`, `highlighter` |
| `arrow` | `arrowMarker`, `arrow`, `arrowUp`, `arrowDown` |
| `shape` | `rect`, `rotatedRect`, `path`, `circle`, `ellipse`, `polyline`, `triangle`, `arc`, `curve`, `doubleCurve` |

- **选**：独立 strip 组 + 飞出（现有 `DRAWING_STRIP_GROUPS` 驱动，strip UI 几乎只跟数据）。
- **备选**：单组内小节标题 → 拒（用户已选 A）。

### 2. 新工具几何语义

| id | 点数 / 完成 | 几何 |
|---|---|---|
| `arrowMarker` | 1 点完成 | 斜向箭头标记（区别于竖直 `arrowUp`/`arrowDown`）；默认 ↗ 固定朝向或两点定向——**选两点定向**更有用：点 1 尾、点 2 头，与 `arrow` 类似但更粗短标记感 |
| `rotatedRect` | 3 点 | P0–P1 底边，P2 定高度（垂直于底边），四角 polygon |
| `path` | 多点（高 totalStep + 双击完成） | 折线 + 末段箭头头（TV「路径」） |
| `circle` | 2 点 | 圆心 + 圆周点（等半径 ellipse / 正圆 polygon） |
| `arc` | 3 点 | 用 KC `arc` 或三点定圆弧折线近似 |
| `curve` | 3 点 | 二次贝塞尔折线近似 |
| `doubleCurve` | 4 点 | 两段三次/双二次贝塞尔折线近似 |

- `arrowMarker`：**选** 两点斜向粗箭头标记（与直线 `arrow` 并存）；单点竖直已有 up/down。

### 3. 注册与 live id

- 全部加入 `LiveDrawingToolId` + `SHAPE_TOOLS`（或拆 `ARROW_TOOLS` 集合仍走同一 `ensureShapeOverlays`）。
- `registerOnce` 改为与 fib 一致的 **可重复 overwrite**（HMR / 修几何），或至少新工具用 overwrite；优先与 annotate `registerTemplate` 对齐。

### 4. 文件拆分

| 文件 | 职责 |
|---|---|
| `chart-drawing-groups.ts` | 三组 catalog + strip 顺序 |
| `chart-drawing-live.ts` | 新 id |
| `chart-shape-geometry.ts`（新，若 overlays 将超 500） | 纯 `build*Figures` |
| `chart-shape-overlays.ts` | ensure + 薄包装 |
| `chart-drawing-icons.tsx` | 组/工具图标 |
| messages | `drawArrowGroup` / `drawShapeGroup` / 各工具键 |

### 5. UI

- 组图标：`brushGroup` 仅笔刷；新增 `arrowGroup`、`shapeGroup`。
- 飞出列表项：图标 + 文案，与现有一致；无收藏列。

## Risks / Trade-offs

- Strip 多两个按钮：略增密度；可接受（用户要 A）。
- 曲线用折线近似：非完美贝塞尔命中；与现有 ellipse 多边形近似同级，可接受。
- `path` / `polyline` 易混淆：文案区分「路径（带箭头）」vs「折线」。
