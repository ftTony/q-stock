# Proposal

## Why

`frontend/src` 已无 Prisma Client，但 web 仍 `postinstall`/`build` 跑 `prisma generate`，Compose `web` 启动时 `prisma migrate deploy`，runner 还拷全量 `node_modules`+schema。迁移与 UI 进程绑在一起，镜像更重、心智混乱。本变更把 **迁移与 Client 生成从 web 运行时拆开**，不改用 Alembic（避免本刀过大）。

## What Changes

- 去掉对 `@prisma/client` 的依赖（确认无 import）；`npm run build` / `postinstall` **不再** `prisma generate`。
- 保留 Prisma **CLI + `frontend/prisma` schema/migrations** 作为迁移真相（本变更不搬 Alembic）。
- Compose：独立 **migrate 一次性服务**（或等价 job）；`web` 启动命令仅 `node server.js`，`depends_on` migrate 成功。
- Dockerfile：`runner` 不再为 migrate 依赖全量 prisma 工作流；可选 `migrate` build target；`mcp` stage 去掉无用 `prisma` 拷贝。
- 文档：`getting-started` / `database` / `deployment` / architecture 写明迁移入口。
- **非目标**：Alembic 全迁、drop `ApiCache` 表、Auth 收敛、MCP 再改。

## Capabilities

### New Capabilities

- `db-migrate-ownership`: 谁在何时跑 Prisma migrate；web 运行时不负责 migrate/generate。

### Modified Capabilities

- `web-runtime-boundaries`: 补充 web **构建/镜像**不得依赖 `@prisma/client` 或启动时 migrate（schema 目录可仍在 frontend 供 CLI）。

## Impact

- `frontend/package.json`、Dockerfile、`docker-compose.yml`、docs。
- 本地/CI：显式 `npm run db:migrate` 或 compose migrate 服务。
- 回滚：恢复 web 启动 migrate 与 generate（git）。
