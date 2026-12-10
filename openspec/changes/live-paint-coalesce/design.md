# Design

## Context

见 proposal.md — Why。现状：`use-rail-depth` 已有 100ms + rAF 合并 WS；`candle-chart` 经 `subscribeBar` + `quoteToLiveBar` 增量改末根，但 `apply(bar)` 仍按 tick 立即调用；后台 Tab 未降深度 REST。

## Goals / Non-Goals

**Goals:**

- 末根 paint ≤ 1/帧（可见）
- hidden 不 flush 图表末根；可见补一次
- 深度 REST hidden ≥60s
- helper 外提，控制 `candle-chart.tsx` 行数

**Non-Goals:**

- 重做盘口已有 coalesce
- 拆分整份 `candle-chart.tsx`
- 服务端/WS 协议变更

## Decisions

1. **独立 coalesce 模块**（如 `live-bar-paint-coalesce.ts`）  
   - latest-wins + rAF 调度；暴露 `push` / `flush` / `cancel` / `setVisible`。  
   - 备选：全写在 `candle-chart` 内 → 否（文件已 ~1000 行）。

2. **visibility 以 `document.visibilityState` 为准**  
   - chart：hidden 只囤 pending；`visibilitychange` → visible 时 flush。  
   - depth：`load()` 算 wait 时若 hidden 用 `HIDDEN_POLL_MS = 60_000`；另听 visibility 以便尽快恢复前台节奏（清长 timer 再 load 或缩短下一次 wait）。

3. **不改 WS 订阅生命周期**  
   - 仍收 tick / 仍可 seed；只降 paint 与 REST。避免重连抖动。

## Risks / Trade-offs

- [后台略旧的末根/盘口] → 回前台立刻 flush / 恢复 poll；可接受。  
- [rAF 在无窗口环境] → SSR/测试无 `requestAnimationFrame` 时同步 flush 或跳过 schedule（测试注入/桩）。  
- [小机] → 纯前端；减少后台 REST 与主线程 paint，无新增服务端热路径。

## Migration Plan

纯前端行为；无需迁移。回滚：去掉 coalesce 包装、恢复即时 `apply` 与原 poll wait。
