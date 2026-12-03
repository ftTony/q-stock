# Design

## Approach

Append-only `TradeNotify` rows at trading mutation points; topbar fetches via React Query and shows a second segment. No email/push in v1.

## Data

```prisma
enum TradeNotifyKind { placed filled rejected }

model TradeNotify {
  id           String
  userId       String
  orderId      String
  kind         TradeNotifyKind
  symbol       String
  assetType    AssetType
  side         OrderSide
  qty          Decimal
  price        Decimal?
  rejectReason String?
  createdAt    DateTime
  readAt       DateTime?
  @@index([userId, createdAt])
  @@index([userId, readAt])
}
```

## Write helper

`recordTradeNotify(client, payload)` in `src/lib/trading/trade-notify.ts`:

- Accept Prisma client or transaction client
- try/catch + `reportError`; never throw to callers of trading
- Called after order create (`placed`), inside/after `applyFillInTx` (`filled`), and on reject updates (`rejected`)

## API

- `GET /api/trade-notifies` → `{ items, unreadCount }`
- `POST /api/trade-notifies/read` body `{ ids?: string[], all?: boolean }`

## UI

- Split or extend `AlertsMenuPanel` → notifications panel with chip tabs (价格 | 下单)
- Badge = `activePriceAlerts + unreadTrade`
- Opening 下单 tab: refetch; mark all read (soft clear badge)

## Constraints

- Small host: list take 20; no unbounded Maps; notify write is single-row insert
- Do not change price-alert email worker behavior
