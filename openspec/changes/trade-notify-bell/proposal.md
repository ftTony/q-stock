# Proposal

## Why

顶栏铃铛目前只展示价格提醒切片，模拟盘下单/成交/拒单没有任何站内入口。限价与止损常由 Worker 异步成交，用户需要在同一铃铛里看到交易事件，而不是只靠页面碰巧刷新。

## What Changes

- 新增 `TradeNotify` 事件表：记录 `placed` / `filled` / `rejected`（不含撤单）
- 在 `placeOrder` / `applyFillInTx` / 拒单路径写入通知；写入失败不阻断交易主路径
- `GET /api/trade-notifies` + `POST /api/trade-notifies/read`；列表 `take ≤ 20`
- 顶栏铃铛改为「价格 | 下单」双分段；角标 = 生效中价格提醒数 + 未读下单通知数
- v1 **仅站内铃铛**（不发邮件/推送）

## Capabilities

### New Capabilities

- `trade-notify-bell`: 模拟盘交易事件落库 + 顶栏铃铛下单段与已读

### Modified Capabilities

- （无；`openspec/specs/` 尚无价格提醒主规格可挂接）

## Impact

- Prisma：`TradeNotify` + User 关系
- 交易：`src/lib/trading/trade-notify.ts` 及 place/fill/reject 调用点
- API：`/api/trade-notifies`、`/api/trade-notifies/read`
- UI：顶栏铃铛面板、i18n、product-status / 功能介绍一句
