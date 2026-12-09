# Tasks

## 1. 画线分组元数据与测试

- [x] 1.1 新增 `chart-drawing-groups.ts`：定义趋势线组子工具列表（含现有线类 + 引擎已有 horizontal/vertical ray/segment 等），并写单测校验组内 id 无重复、必含 segment/ray/straight/horizontal/vertical/parallel/priceLine（TDD）
- [x] 1.2 扩展 `DrawingTool` 联合类型与 `DrawingToolIcon`，覆盖新增子工具；目视/类型检查通过

## 2. 画线条 UI

- [x] 2.1 抽出 `chart-drawing-strip.tsx`（portal 飞出）：指针、趋势线组、fib/brush 直出、清空；`candle-chart-overlays.tsx` 变薄且 &lt;500 行
- [x] 2.2 接入 `CandleChart`/`startDrawing`：飞出选工具可 `createOverlay`；设置关闭画线时整条不渲染；手动点选趋势线子工具与清空可验证

## 3. 指标 catalog 与 sync

- [x] 3.1 新增 `chart-indicator-catalog.ts`（family、engineName、描述 key、alwaysOn）；单测：每条恰一 family、现有五指标均在目录、空 Structure 可不列出（TDD）
- [x] 3.2 扩展 settings flags + `syncCandleIndicators` 按 catalog 创建/移除（含 KDJ/SAR 等本期条目）；旧五键兼容；并发上限拦截有单测或纯函数可测

## 4. 指标浏览壳 UI

- [x] 4.1 实现 `chart-indicator-library-panel.tsx`：家族侧栏（隐藏空家族）、列表、详情中性文案、「加到图表」；i18n zh-CN + en
- [x] 4.2 `SymbolChartIndicatorStrip`：「更多」改为打开库；快捷芯片与库开关同源；收藏可选 localStorage（≤32）；文件 &lt;500 行

## 5. 集成验收

- [x] 5.1 桌面个股图：趋势线飞出画水平线；指标库按 Momentum 加 RSI；刷新后 flags 仍在；多图只读格无画线条
- [x] 5.2 相关单测通过（`npm test` 或项目惯用过滤命令）；`openspec validate --change chart-tool-taxonomy` 通过

## Workflow follow-up

- 用户确认后再 `openspec-write-plan` / apply；归档时同步 delta 到 `openspec/specs/`。
- 后续变更：选中画线浮动样式条；其它画线分组；扩 Structure/SMC 指标。
