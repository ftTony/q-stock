# Proposal

## Why

个股右侧栏盘口 / 分笔 / 资金分布在非连续竞价时段会直接空态，且跳过 REST 避免长桥超时。用户盘后仍需要可读的「最后一档」收盘快照，而不是像坏了一样的空白。

## What Changes

- 盘中成功拿到的 depth / trades / capital 写入 Redis（TTL 72h）最后一档快照。
- 盘后前端带 `snapshot_only=1` 只读缓存；盘中上游失败也可回落快照。
- UI 标「收盘快照」；无缓存时空态区分休市无快照 vs 权限。
- **非目标**：造假档、盘后硬拉长桥 L2、本次接富途资金流 API。

## Capabilities

### New Capabilities

- `rail-session-snapshot`: 右侧栏盘口/分笔/资金的 last-good 快照读写与盘后展示。

### Modified Capabilities

- （无已归档主规格直接覆盖；以新建为准。）

## Impact

- `backend/app/services/market/rail_snapshot_cache.py`、`advanced.py`、`quote_ws.py`、`market_advanced` 路由。
- 前端 `use-rail-depth`、`symbol-rail-depth`、`symbol-funds-panel`、i18n。
- 小机：仅按订阅/请求写有界键；盘后不再打券商 Connect。
