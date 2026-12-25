# Design

## Context

See `proposal.md` — Why。当前 `frontend/src/lib/cache.ts` 为 memory + Prisma `ApiCache` 双写；调用方仅 SEO metadata 与 Adanos。`google-id-token.ts` 无引用。`@auth/prisma-adapter` 在 package.json 但源码无 import。`docs/architecture.md` 仍画 Node Worker。生产默认单机 web+api+worker+db+redis。

## Goals / Non-Goals

**Goals:**

- 请求路径零 Prisma 缓存 I/O；`cache.ts` 保持 `getCached` / `setCached` / `cachedFetch` 签名。
- 文档拓扑与 `backend/app/worker` 一致。
- 删除确认无引用的 auth/adapter 死依赖。

**Non-Goals:**

- Next 镜像彻底去掉 `@prisma/client`（migrate 仍在 frontend）。
- 给 Next 加 Redis 客户端或经 FastAPI 代理缓存。
- MCP / Auth 收敛、billing/learn 脚本 HTTP 化。

## Decisions

### 1. 缓存 = 有界内存，去掉 DB 层

- **选择**：保留现有 `Map` + `CACHE_MEMORY_MAX`（默认 250）；删除 `prisma.apiCache.*`。
- **理由**：1GB 单 web；SEO/Adanos TTL 短；避免 web 持有 DB 连接池。
- **备选**：Next→Redis（多一依赖与连接）；经 FastAPI Redis（多一跳延迟）。均推迟到真多副本时。

### 2. 文档以 architecture 为主，交叉修矛盾句

- 改 diagram、原则列表、目录说明中的 Node Worker / `resolve-market-creds` / 扶摇硬关（若与 router 不符）。
- getting-started / market-trading 仅改仍错误的句子，不扩写。

### 3. 孤儿与依赖

- 删除 `lib/auth/google-id-token.ts`。
- 移除 `@auth/prisma-adapter`；保留 `@prisma/client` 供 scripts + migrate。
- `lib/billing/{redeem,grant-pro,events,entitlements}` 仅 scripts 使用 → 本变更不删，在 tasks 里加「请求路径无 import」核对。

### 4. 验证方式

- `rg`：`src/app` + 热路径 lib 无 `@/lib/db`。
- `npx tsc --noEmit`。
- 可选：cache 单元测（TTL / 上限），TDD 优先写测再改实现。

## Risks / Trade-offs

- [多副本 web 缓存不共享] → 接受；部署说明保持单 web；日后可迁 Redis。
- [进程重启丢 SEO 缓存] → 冷启动多打 FastAPI/上游；TTL 本就短。
- [ApiCache 表残留] → 不强制 drop migration；避免本变更碰 schema；可另开清理。

## Migration Plan

1. 合入后无需数据迁移；旧 `ApiCache` 行可忽略。
2. 回滚：恢复 `cache.ts` Prisma 分支即可。
3. 部署：常规 web 滚动；无 worker 特殊步骤。

## Open Questions

- 无（多副本 Redis 列为后续变更）。
