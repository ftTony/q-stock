# Tasks

## 1. Package & docs scripts

- [x] 1.1 从 `frontend/package.json` 移除 `@prisma/client`；`build`/`postinstall` 去掉 `prisma generate`；保留 `db:migrate*`；`npm install` 后 lock 更新
- [x] 1.2 `rg "@prisma/client" frontend` 无源码命中；`npx tsc --noEmit` 通过

## 2. Docker / Compose

- [x] 2.1 Dockerfile 增加 `migrate` target（prisma CLI + schema）；`runner`/`mcp` 去掉不必要的 prisma 拷贝；web 不再在 CMD 里 migrate
- [x] 2.2 `docker-compose.yml`：`migrate` 一次性服务 + `web` `depends_on` completed；`web` command 仅启动 Next
- [x] 2.3 更新 `.env.example` 如有 migrate 相关说明（可选）

## 3. Docs & verify

- [x] 3.1 更新 `docs/getting-started.md`、`database.md`、`deployment.md`、`architecture.md`（迁移入口与 web 职责）
- [x] 3.2 对照 `db-migrate-ownership` + `web-runtime-boundaries` 验收
- [x] 3.3（可选）本地 `npm run db:migrate --dry-run` 或 `--help` / `prisma migrate status` 冒烟

## Workflow follow-up

- 完成后 archive + sync 主 specs。
- 后续：Alembic、runner node_modules 瘦身、drop ApiCache。
