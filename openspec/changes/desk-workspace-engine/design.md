# Design

## Context

See proposal.md — Why. Today: fixed symbol workbench + capped `/multi-chart` grid; recent-tabs are symbol identity only. No freeform widget canvas. Production is 1GB/1 vCPU — desk work is client-side but K-line instances must be capped.

## Goals / Non-Goals

**Goals:**
- `/desk` with tabs, template gallery, RGL snap canvas, component toolbox
- Local zustand + localStorage; hard caps (8 / 12 / 4)
- Chart + Quote real; other catalog items placeholder
- Files under ~500 lines; `qt-*` / `wb-shell` tokens

**Non-Goals:**
- Replacing symbol recent-tabs or `/multi-chart` in v1
- Cloud sync, free absolute overlap without grid, full Futu widget matrix
- H5 full canvas editor

## Decisions

1. **Route `/desk` (not `/workspace`)**  
   Avoid clash with B2B `/workspace/[id]` in PRD. Sidebar entry under research/look nav.

2. **`react-grid-layout` over `@xyflow/react` / docking**  
   Screenshot UX is tiled snap widgets. xyflow is node-graph; docking is VS Code style. RGL matches free grid + resize.

3. **Zustand + localStorage key `qstock.desk.v1`**  
   Same pattern as recent-symbols / layout prefs. No server round-trip on request path.

4. **Widget registry**  
   `type → { category, labelKey, defaultSize, Component }`. Chart/Quote mount thin wrappers around existing chart/quote pieces; never `symbol-page-client`.

5. **Presets as factories**  
   blank, securities (chart+quote), multi-symbol 2×2 charts, multi-period same symbol — produce `widgets` + RGL `grid`.

6. **Drag/resize perf**  
   While dragging/resizing, set a `layoutBusy` flag so chart widgets pause heavy redraw; chart count hard-capped at 4.

## Risks / Trade-offs

- [Risk] Multiple klinecharts OOM → Mitigation: max 4 charts; pause on drag; dynamic import chart module.
- [Risk] File bloat in one desk page → Mitigation: split `desk-page` / `tab-bar` / `canvas` / `gallery` / `toolbox` / `widgets/*`.
- [Risk] Users expect all toolbox tiles live → Mitigation: placeholders with neutral copy; registry ready for later.

## Migration Plan

No server migration. New localStorage key. Rollback: remove `/desk` route, sidebar link, desk modules, and optional RGL dependency.

## Open Questions

无（路由、画布模型、一期 widget 范围已在产品对话锁定）。
