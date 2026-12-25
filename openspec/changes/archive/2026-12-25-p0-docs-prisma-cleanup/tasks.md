# Tasks

## 1. Docs

- [x] 1.1 更新 `docs/architecture.md`：图与表改为 Python worker；删除/更正 `resolve-market-creds.ts`、Node Alert Worker、扶摇硬关等过时陈述；目视核对与 `backend/app/worker/loop.py` 职责一致
- [x] 1.2 扫描并修正 `docs/getting-started.md` / `market-trading-tech.md` / `deployment.md` 中与 1.1 矛盾的句子（仅改错句）；`rg "Alert Worker \(Node\)|resolve-market-creds|providers/\*"` 在 docs 无误报

## 2. Cache（TDD）

- [x] 2.1 新增 `frontend/src/lib/cache.test.ts`：覆盖 TTL 命中/过期、超出 `CACHE_MEMORY_MAX` 时有界裁剪；测试失败先红
- [x] 2.2 改写 `frontend/src/lib/cache.ts`：移除全部 Prisma/`@/lib/db` 用法，保留 memory API；跑通 2.1 测试且文件仍调用方兼容
- [x] 2.3 确认 `symbol-metadata.ts` / `adanos/client.ts` 仍只依赖 `cachedFetch` 签名；`tsc` 相关无报错

## 3. 孤儿与依赖

- [x] 3.1 删除 `frontend/src/lib/auth/google-id-token.ts`；全仓无残留 import
- [x] 3.2 从 `frontend/package.json` 移除 `@auth/prisma-adapter`（确认无引用后 `npm install` / lock 更新）；保留 `@prisma/client` 供 scripts
- [x] 3.3 核对 `frontend/src/app` 与 RSC 热路径 lib：`rg "from [\"']@/lib/db|@prisma/client"` 无命中（允许 `scripts/`、`lib/learn/*` 脚本链、`lib/billing/*` ops）

## 4. Verification

- [x] 4.1 `cd frontend && npx tsc --noEmit` 通过
- [x] 4.2 跑 cache 单测（项目既有 test runner，如 `vitest`/`node:test`）；失败则修至绿
- [x] 4.3 对照 spec：请求路径无 Prisma 缓存；architecture 文档描述 Python worker

## Workflow follow-up

- 合入并验证后 `openspec-archive-change`；将 `web-runtime-boundaries` 同步进 `openspec/specs/`。
- 后续变更（非本 tasks）：MCP 迁出 Next、Auth 收敛、ApiCache 表 drop migration。
