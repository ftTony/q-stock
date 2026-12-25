# Design

## Context

See `proposal.md` — Why。`frontend/src` 已无 Prisma import；`web` 仍 `npx prisma migrate deploy && node server.js`；`build`/`postinstall` 仍 generate；runner 拷 `node_modules`+`prisma/`。

## Goals / Non-Goals

**Goals:**

- web 启动 = 只跑 Next；migrate 独立。
- 去掉 `@prisma/client` 与无意义的 generate。
- 文档与 Compose 一致。

**Non-Goals:**

- 迁到 Alembic / 移动 `schema.prisma` 出 frontend（可后续）。
- 把 runner 的 `node_modules` 极致裁到只含 standalone（可后续；本刀至少去掉 migrate 耦合与 Client）。

## Decisions

### 1. 保留 Prisma CLI 作迁移工具

- schema 仍在 `frontend/prisma`。
- `prisma` 包保留在 `dependencies` 或仅 migrate 镜像需要（优先：保留在 frontend deps 供 `db:migrate` + migrate 容器 `npx prisma`）。
- **不**引入 Alembic。

### 2. Compose `migrate` 一次性服务

```yaml
migrate:
  build: frontend Dockerfile target migrate  # 或复用 deps+prisma
  command: npx prisma migrate deploy
  restart: "no"
  depends_on: db healthy
web:
  depends_on:
    migrate:
      condition: service_completed_successfully
  command: node server.js
```

本地无 Compose 时：`cd frontend && npm run db:migrate`。

### 3. package.json

- 删除 `@prisma/client`。
- `postinstall`：去掉 prisma generate（可留空或删 postinstall 若只为此）。
- `build`: `next build`（或 `build:web` 对齐）。
- 保留 `db:generate` 脚本但标注 optional/遗留，或删除 generate 脚本避免误导。

### 4. Dockerfile

- 新增 `migrate` target：node + prisma CLI + `prisma/` + `DATABASE_URL`。
- `runner`：启动不跑 migrate；可停止向 runner 拷贝 `prisma/`（若不再需要）。
- `mcp`：去掉 `COPY prisma`（MCP 不迁库）。

## Risks / Trade-offs

- [多人忘记先 migrate] → Compose depends_on；docs 醒目；CI 显式一步。
- [仍装 prisma CLI 体积] → 小于 Client+generate 绑 build；极致瘦身后续再做。
- [standalone 仍拷全量 node_modules] → 已知债，本刀不承诺解决。

## Migration Plan

1. 改 package / Dockerfile / compose。
2. 本地 `npm i`、migrate、起 web 验证。
3. 回滚 git。

## Open Questions

- 无。
