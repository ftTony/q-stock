# Proposal

## Why

行情实现已大部分在 FastAPI `services/market`，但 Next 仍通过 `@/lib/market` → `providers/*.ts` 直连券商/交易所（SSR、MCP K 线、sitemap、遗留 lib）。双栈浪费内存且易漂移。需切断 Node 行情运行时，补齐 Python 缺口（OKX / Fuyao / IPO），并删除 TS providers。

## What Changes

- Python 实现 OKX（crypto failover）、Fuyao（A 股，配置即开）、Longbridge/Futu IPO（填满 `resolve_ipo` stub）。
- Markets SSR、home snapshot、MCP candles、sitemap 脚本改为 FastAPI / Python worker，禁止 Node import providers。
- 删除 `frontend/src/lib/market/providers/`；UI 仅保留 type + `apiFetch`。
- MCP 传输层仍留 Next allowlist；仅换数据源。

## Capabilities

### New Capabilities

- `node-market-retirement`: Node 不得再直连行情；providers 目录移除后的契约。

### Modified Capabilities

- （无强制归档主规格；delta 写入本变更 `specs/`）

## Impact

- 代码：`backend/app/services/market/{okx,fuyao*,*_ipo}.py`、`router`/`facade`/`content`；前端 SSR/MCP/SEO；docs。
- **BREAKING**：依赖 Node `@/lib/market` 直连的脚本须改 API/worker。
- 非目标：warrants / LB circuit；不恢复 `worker:node`。
