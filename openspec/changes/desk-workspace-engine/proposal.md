# Proposal

## Why

学习型投研终端需要可编排的多面板看盘工作区：用户要在同一画布拖放图表/报价等组件，并用多套布局切换场景。现有个股页与固定 `/multi-chart` 无法覆盖「自由网格 + 布局页签 + 组件工具箱」路径。

## What Changes

- 新增桌面路由 `/desk`：多布局页签、模板画廊、snap-to-grid 可拖拽画布、组件工具箱
- 本地持久化多布局（zustand + localStorage）；硬上限：布局 ≤8、每布局 widget ≤12、K 线 widget ≤4
- 一期实装图表与行情报价 widget；其余工具箱条目可占位
- **不**改造个股顶栏 recent-tabs；**不**做云同步；H5 不做完整画布

## Capabilities

### New Capabilities

- `desk-workspace`: `/desk` 多布局工作区引擎（页签、模板、画布、工具箱、持久化与性能上限）

### Modified Capabilities

- （无；`openspec/specs/` 尚无相关主规格）

## Impact

- 前端：新 `src/components/desk/*`、`src/lib/desk/*`、`src/stores/desk-workspace-store.ts`、`src/app/[locale]/desk/page.tsx`
- 依赖：引入 `react-grid-layout`
- 壳层：侧栏入口与 `main-app-shell` fluid 路径纳入 `/desk`
- 无后端 API / Worker 变更；小机约束靠客户端 widget 上限
