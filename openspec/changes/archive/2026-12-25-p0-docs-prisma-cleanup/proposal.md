# Proposal

## Why

行情与 Worker 已迁到 Python，但架构文档仍描述 Node Worker / 已删模块，且 Next **请求路径**仍经 Prisma `ApiCache` 做 SEO/情绪缓存。文档误导运维与新人；Prisma 在 1GB web 进程里增加连接与 OOM 风险。需先收 P0：对齐文档 + 清出 web 运行时 Prisma。

## What Changes

- 修订 `docs/architecture.md`（及直接矛盾的 getting-started / market-trading 片段）：Worker=Python、行情凭证在 FastAPI、扶摇按 env 启用、sitemap 由 Python 预写。
- Next `cachedFetch` / `lib/cache`：**去掉 Prisma `ApiCache` 落库**，仅保留有界内存缓存（失败软降级）；SEO metadata 与 Adanos 客户端行为不变，仅缓存介质变。
- 删除无引用孤儿：`google-id-token.ts`；移除未使用的 `@auth/prisma-adapter` 依赖（若确认无 import）。
- 标明 ops 脚本（`grant-pro` / learn import / redeem）可继续用 Prisma CLI，**不**进入 Next Route Handler / RSC 热路径。
- **非目标（本变更不做）**：MCP 迁出 Next、Auth 全收敛、行情能力矩阵、billing/learn 脚本改打 FastAPI、从 `package.json` 完全移除 `@prisma/client`（迁移仍由 `frontend/prisma` 拥有）。

## Capabilities

### New Capabilities

- `web-runtime-boundaries`: Next web 进程在请求路径上的数据访问边界（禁止热路径 Prisma；缓存有界；文档与实现一致的架构陈述约束另见 Impact，不单独立 spec）。

### Modified Capabilities

- （无）主库 `openspec/specs/` 尚无相关已归档能力可改；本行为由新建 `web-runtime-boundaries` 承载。

## Impact

- **代码**：`frontend/src/lib/cache.ts`；调用方 `symbol-metadata.ts`、`adanos/client.ts` 无需改 API；删 `auth/google-id-token.ts`；`package.json` 依赖修剪。
- **文档**：`docs/architecture.md` 必改；交叉检查 `getting-started.md` / `market-trading-tech.md` / `deployment.md` 矛盾句。
- **运行时**：多副本 web 之间 SEO/Adanos 缓存不再经 Postgres 共享（单机 1GB 部署可接受）；DB 少写 `ApiCache`。
- **保留**：`prisma migrate` / `db:generate`、ops scripts、MCP + Auth 410 壳仍在 Next。
