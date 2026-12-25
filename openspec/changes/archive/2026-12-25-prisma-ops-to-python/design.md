# Design

## Context

See `proposal.md` — Why。FastAPI 已有 `app.services.billing_redeem.grant_pro_plan` / `redeem_code` 与 `app.services.learn_import` + `POST /api/v1/admin/learn/articles`。Next 侧 Prisma 模块仅被 `scripts/grant-pro.ts`、`create-redeem-code.ts`、`import-learn.ts` 引用。

## Goals / Non-Goals

**Goals:**

- ops 与 FastAPI 共用一套写库逻辑；`frontend/src` 零 Prisma import。
- 保持 `npm run billing:grant-pro` / `billing:create-code` / `learn:*` 可用（实现换成 Python）。

**Non-Goals:**

- 迁移系统迁出 Prisma；去掉 web 镜像 `prisma generate`。
- MCP / Auth；drop `ApiCache` 表。

## Decisions

### 1. CLI 形态：`python -m app.cli.*`

- 在 `backend/app/cli/` 增加 `grant_pro.py`、`create_redeem_code.py`（argparse + asyncio + SessionLocal）。
- 复用 `grant_pro_plan`；新建 RedeemCode 行（对称 TS 字段）。
- **备选**：仅 admin HTTP + curl — DX 较差，仍可给 learn 用。

### 2. Learn scripts → HTTP 或 Python

- 优先：`import-learn.ts` 改为读本地 JSON/TS 产物后 `POST` admin API（需 `LEARN_IMPORT_SECRET` + `API_INTERNAL_URL`）；或新增 `python -m app.cli.learn_import` 读同一数据源。
- 若 seed 数据仍在 TS：薄脚本只负责序列化 payload，不碰 Prisma。
- 删除 `src/lib/learn` DB 助手后，页面继续读磁盘快照 / FastAPI。

### 3. 删除与保留

- **删**：billing Prisma 四件套、learn DB 四件套、无引用则 `db.ts`。
- **留**：`billing/client-events.ts`、`billing/limits.ts`、Learn 只读 articles/snapshot 模块、`prisma/` 迁移。

### 4. 文档

- `getting-started` 脚本表更新命令说明；`database.md` 标注 ApiCache 遗留。

## Risks / Trade-offs

- [Learn seed 仍依赖 TS 文章源] → 薄转换脚本或 Python 读 JSON；不把文章编译进 Prisma。
- [运维忘设 LEARN_IMPORT_SECRET] → 脚本清晰报错。
- [create_redeem 无现成 service] → CLI 内小函数，字段对齐 model。

## Migration Plan

1. 先加 Python CLI 并改 npm scripts，验证 grant/redeem/learn。
2. 再删 TS Prisma 模块与 `db.ts`。
3. 回滚：恢复脚本与 lib（git）。

## Open Questions

- 无（learn 数据源以现有 `import-learn.ts` 输入为准，实现时选 HTTP 或 Python 读同一文件）。
