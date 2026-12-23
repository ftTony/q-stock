# Design

## Context

- 画线创建仍走 `createUserDrawingOverlay` → `chart.createOverlay`；自定义图形模式见 `chart-fib-overlays` / `chart-measure-overlays`（`registerOverlay` + `createPointFigures`）。
- 测量组已有 `datePriceRange`（Δ价 / Δ% / 天数）与 `anchoredVwap`；磁吸 / 连续已在 `chart-drawing-interaction`。
- KLineCharts **无**内置 long/short position；需自定义 overlay（与 Fib 扩展同路径）。
- 见 proposal.md — Why；行为契约见两份 delta specs。

## Goals / Non-Goals

**Goals**

- 自定义 `longPosition` / `shortPosition`：三点（入场 → 止损 → 目标），风险/收益区 + R:R 标签。
- `datePriceRange` 标签补 bar count；新增 `measureRuler` 常驻测距（与范围框区分交互/视觉）。
- 纯函数可单测（价位几何、R:R、根数）；懒注册，不涨请求路径。

**Non-Goals**

- 与 paper 订单 / 计划模板自动双向绑定；云同步；跨周期复现。
- Pitchfork / 回归通道 / Gann / 形态模板。
- 服务端计算或 Worker。

## Decisions

1. **工具归属**：全部进现有 **measure** flyout（TV 亦归 Predictions & measurement）。不新增 strip 顶栏分组，避免工具条变胖。
2. **持仓交互**：`totalStep: 4`（三点 + 结束）— ① 入场 ② 止损 ③ 目标。多头默认止损在入场下方、目标在上方；空头相反。用户拖乱几何时仍画线，R:R 按绝对值距离算，方向非法时标签显示「—」而非假比例。
3. **R:R 公式**：`reward / risk`，其中 `risk = |entry − stop|`，`reward = |target − entry|`；展示 `1 : x`（x 一位小数）。**不**乘股数、**不**读账户权益（避免与风控条抢语义；后续绑定另立变更）。
4. **着色**：风险区用 `--down` / 空头风险语义对齐用户涨跌色设置；收益区用 `--up`；半透明 fill + 细水平线。不引入第三套「多绿空红」硬编码绕过主题。
5. **测量尺 vs 范围框**：
   - `datePriceRange`：保留矩形 + 中心标签；标签增加 `· Nb`（N = bar count）。
   - `measureRuler`：对齐 TradingView——涨跌色半透明框、竖直方向箭头、多行徽章（价差/%、`N bars, Nd`、`Vol …`）；**常驻** overlay（可清线删除），不做 ephemeral。无 tick 列（缺统一 tick size）。
6. **根数计算**：用主图 `overlay.points` 的 `timestamp` 在当前已加载 candles 上找最近索引，`|i1 − i0|`（或含端点 `+1`，实现时与测试固定一种：**选定两端 inclusive 的 bar 数，至少为 1**）。找不到则省略根数片段。
7. **文件拆分**：新建 `chart-position-overlays.ts`（+ test）；根数/标签纯函数可放 `chart-measure-overlays.ts` 或抽出 `chart-measure-math.ts` 若 measure 文件将超 ~500。`chart-drawing-live` / groups / icons / ensure 薄改。
8. **小机**：无网络；overlay 仅主 pane；禁止按根扫全表以外的额外结构。

## Risks / Trade-offs

- **[Risk] 三点顺序与 TV 不完全一致** → Mitigation：文案/空态用「入场 → 止损 → 目标」；磁吸降低误点。
- **[Risk] 根数依赖已加载 K 线窗口** → Mitigation：不可用时降级，不抛错。
- **[Risk] 样式条对自定义 fill 支持有限** → Mitigation：第一刀锁定主题色；颜色菜单能改描边则改，否则仅删除/锁定。
- **[Trade-off] 不做 paper 绑定** → 计划轨仍手填；持仓框先当「规则草图」。

## Migration

- 新工具 id 仅增量；旧画线 JSON 无 position/ruler → 无迁移。
- i18n 补齐 zh-CN 等现有 locale 键；缺译可暂时回落英文键名（与既有 Fib 扩展一致）。

## Open Questions

- 无阻塞项。若评审坚持测量尺 ephemeral，仅改 `measureRuler` 完成时自动 `removeOverlay` 策略，不改 position 规格。
