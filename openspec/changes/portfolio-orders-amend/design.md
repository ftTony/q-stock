# Design

## Context

See proposal.md — Why. Today Portfolio 挂单是单行文案 + 仅撤单；成交 `slice(0, 10)`。改单已在 `PATCH /api/trading/orders`、`useModifyOrder`、`TradeDeskPendingRow`（个股 Trade Desk / Desk Orders）落地。`portfolio-paper-section.tsx` 已近体量上限，不宜再堆行内 amend。

## Goals / Non-Goals

**Goals:**

- 组合页挂单具备与 Desk 同语义的改单（qty + limit/stop）
- 挂单 / 成交改为终端密度表；买卖用涨跌色
- 成交列表客户端分页（页大小有界）
- 拆文件保持 &lt;500 行

**Non-Goals:**

- 新 `/orders` 路由、「查看更多」跳 Desk
- 改动 `modifyOrder` / 撮合 / PIN 策略
- 市价单改价（仅 qty；与 Desk 一致）

## Decisions

1. **复用 amend 交互，抽共享行组件**  
   - 从 `TradeDeskPendingRow` 抽出可复用的 pending amend 行（或 portfolio 专用行但调用同一 `onModify` 契约），避免两套校验分叉。  
   - 备选：Portfolio 内联复制 — 否决（双维护）。

2. **布局：双列表格，非独立页**  
   - 保持 `sm:grid-cols-2` 挂单 | 成交；表头 + 行内操作。  
   - 成交表底部分页（dense：上一页 / n / 下一页），无外链。

3. **数据仍有界**  
   - 成交沿用 API `take` 上限；前端按页切片展示。  
   - 改单成功后依赖现有 React Query invalidate（与 Desk 相同 hooks）。

4. **文件拆分**  
   - `portfolio-pending-orders.tsx` — 挂单表 + amend/cancel  
   - `portfolio-recent-fills.tsx` — 成交表 + 更多链接  
   - `portfolio-paper-section.tsx` 只编排  
   - i18n：改单 / 保存 / 取消编辑 / 查看更多 / 失败文案（优先复用 `trading` 已有 desk 键）

## Risks / Trade-offs

- [Risk] Desk 与 Portfolio 行 UI 略有差异 → Mitigation：共享校验与 `onModify` 契约，视觉允许 portfolio 略简  
- [Risk] `portfolio-paper-section` 再膨胀 → Mitigation：强制拆 sibling，PR 前数行数  

## Migration Plan

- 纯前端能力对齐；无 DB/API 迁移。回滚即还原 Portfolio UI，Desk 改单不受影响。
