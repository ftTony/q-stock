# Proposal

## Why

P0 已去掉请求路径 Prisma 缓存，但 `frontend/src/lib/billing/*` 与 `lib/learn/*` 仍用 Prisma 服务 npm ops 脚本；`@/lib/db` 仍留在 web 树。FastAPI 已有 `grant_pro_plan` / redeem / `admin/learn`，应把 ops 收敛到 Python，从 `frontend/src` 删除 Prisma 业务模块，降低误导入与镜像认知负担。

## What Changes

- 新增（或补齐）Python CLI / 管理入口：`grant-pro`、`create-redeem-code`；learn import/seed 改走 FastAPI admin 或 Python 服务（与现有 `LEARN_IMPORT_SECRET` 对齐）。
- `package.json` 的 `billing:*` / `learn:*` 改为调用 `uv run` / HTTP，不再 `tsx` + Prisma。
- 删除 `frontend/src/lib/billing/{redeem,grant-pro,events,entitlements}.ts`（保留 `client-events` / `limits`）；删除仅服务脚本的 `lib/learn/{from-db,import-articles,rebuild-snapshot,seed-from-ts}.ts`。
- 若无引用则删除 `frontend/src/lib/db.ts`；**保留** `frontend/prisma` 迁移与 `db:migrate*`（本变更不把迁移搬到 Alembic）。
- 次要：`docs/database.md` 等将 `ApiCache` 标为遗留可删，不强制 drop migration。
- **非目标**：MCP 迁出 Next；Auth 壳再收敛；去掉 `@prisma/client` / `postinstall prisma generate`；drop `ApiCache` 表。

## Capabilities

### New Capabilities

- `admin-ops-cli`: 运维向的 Pro 发放、兑换码创建、Learn 导入通过 Python/FastAPI 完成，不经 Next Prisma 业务库。

### Modified Capabilities

- `web-runtime-boundaries`: 收紧为 `frontend/src`（不含 `prisma/` 与纯 scripts 壳）不得再含 Prisma 计费/Learn 写库模块；ops 脚本不得 import `@/lib/db`。

## Impact

- **backend**：小 CLI 或 admin 路由；复用 `billing_redeem.grant_pro_plan` / `learn_import`。
- **frontend**：删 orphan lib；npm scripts 换实现；开发者文档/getting-started 脚本说明。
- **运维**：grant/redeem/learn 命令路径变化（同名 npm script 尽量保持）。
