# Tasks

## 1. Rail guide order step

- [x] 1.1 `SymbolRailGuide` 支持 `canOrder`（或等价）：无下单能力时从 STEPS 去掉 order；有则 `prepare("order")` 调用传入的 `onGoOrder`。用 `?guide=1` 在股票页可见 spotlight 对准交易入口。
- [x] 1.2 `SymbolOrderRail`：`onGoOrder` 改为 `onRequestOrder`（指数不传 / canOrder=false）。确认计划面板「去下单」仍走原路径。

## 2. Review revise rules

- [x] 2.1 `SymbolReviewRail`：解析修正目标 id（`getBoundStrategyId` → 本标的最近带 `strategyId` 的单）；有则 `router.push(/strategies/[id])`，无则 `onOpenPlan`。点「修正规则」行为符合上述优先级。
- [x] 2.2 更新 zh-CN / en `reviewFootnote`（必要时微调 `reviewRevise`）与行为一致；空态「去计划」文案不变。

## 3. Verification

- [x] 3.1 桌面：股票页 `?guide=1` 三步中第二步打开下单 Dock；指数页无下单步或可跳过。复盘有绑定/有标签单点「修正规则」进实验室；无则回计划。（单元测试覆盖 id 解析；导览/跳转需页面手测）


## Workflow follow-up

- Archive after review (`/openspec-archive-change`).
