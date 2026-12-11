# Proposal

## Why

组合页是模拟账户主路径，但挂单只有撤单、成交只是窄列表，改单能力却落在个股 Desk。用户在账户页无法完成「看挂单 → 改量价 → 撤单」闭环，两列摘要也偏散、信息不足。

## What Changes

- 组合页挂单支持**改单**（qty + limit/stop），复用已有 `PATCH /api/trading/orders` 与 `useModifyOrder`
- 挂单 / 最近成交改为终端密度表格（方向涨跌色、量价、时间；挂单含改单/撤单）
- 最近成交客户端分页（不新建 `/orders`，不做「查看更多」跳转）
- 空态与字号层级与组合页其余区块对齐

**Out of scope**

- 独立订单中心路由 / Desk「查看更多」入口
- 改单 API / 撮合逻辑变更
- 富途实盘改单
- 挂单 PIN 策略变更（沿用现有 `useModifyOrder` / 撤单确认行为）

## Capabilities

### New Capabilities

- `portfolio-paper-orders`: 组合页模拟挂单与成交列表的展示、改单、撤单与「更多」导航

### Modified Capabilities

- （无 — `openspec/specs/` 尚无既有 capability）

## Impact

- `portfolio-paper-section.tsx` 及抽出的挂单/成交子组件
- `portfolio/page.tsx`：接入 `useModifyOrder`；成交列表文案 /「更多」链接
- i18n（`trading` / `portfolio`）：改单、保存/取消编辑、查看更多
- 复用 `TradeDeskPendingRow` 交互模式或抽共享 amend 行，避免双份逻辑分叉
- 无新增请求路径重计算；列表仍 `take` 有界
