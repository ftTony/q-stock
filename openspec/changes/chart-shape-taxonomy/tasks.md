# Tasks

## 1. Taxonomy catalog + live ids

- [x] 1.1 拆分 `BRUSH_SHAPE_TOOLS` 为 `BRUSH_TOOLS` / `ARROW_TOOLS` / `SHAPE_TOOLS`；更新 `DRAWING_STRIP_GROUPS` 顺序与组 id（`brush` / `arrow` / `shape`）；扩展 `DrawingStripGroupId` / `DrawingIconId` → 验证 `chart-drawing-groups.test.ts` 组顺序与各组工具列表
- [x] 1.2 将七个新 id 及现有 shape/arrow 映射写入 `LiveDrawingToolId` + `LIVE_IDS` → 验证 `isLiveDrawingTool` 对新 id 为 true
- [x] 1.3 补组/工具 i18n（`drawArrowGroup`、`drawShapeGroup`、各 `draw*` 键；zh-CN 及其他已有 locale）→ 验证键存在且 strip 测试不依赖缺失文案

## 2. Geometry builders (TDD)

- [x] 2.1 实现并单测 `buildRotatedRectFigures` / `buildCircleFigures` / `buildPathFigures`（末段箭头）→ 验证 vitest 覆盖倾斜矩形、等半径、路径箭头
- [x] 2.2 实现并单测 `buildArcFigures` / `buildCurveFigures` / `buildDoubleCurveFigures` / `buildArrowMarkerFigures`（两点斜向标记；与竖直 up/down 区分命名）→ 验证 vitest 点数不足返回空或预览、完成态有 figure
- [x] 2.3 若 `chart-shape-overlays.ts` 将超 ~500 行，抽出 `chart-shape-geometry.ts` 纯函数 → 验证 overlays 文件 &lt;500 且 ensure 仍注册全部 name

## 3. Register + strip chrome

- [x] 3.1 `ensureShapeOverlays` 注册全部新模板（点数 / totalStep 按 design）；`overlay-ensure` 的 SHAPE 集合含新 id；箭头组工具也走同一 ensure → 验证 ensure 单测 name 集合与幂等/可覆盖策略
- [x] 3.2 `chart-drawing-icons` 增加 `arrowGroup` / `shapeGroup` 与各新工具图标；strip 随 catalog 渲染三组 → 验证图标 case 齐全、groups 测试绿
- [ ] 3.3 手动冒烟：三组飞出内容正确；各新工具可画一笔、清线可清、磁吸不炸 → 验证目视通过

## 4. Integration check

- [x] 4.1 跑 drawing 相关 vitest（groups / shape / overlay-ensure / icons 若有）→ 验证全部通过

## Workflow follow-up

- 实现完成后按需 `/openspec-archive-change`；不自动 commit/push。
