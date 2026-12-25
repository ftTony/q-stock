# Tasks

## 1. Python CLI

- [x] 1.1 新增 `backend/app/cli/grant_pro.py`（email + days → `grant_pro_plan`）；`uv run python -m app.cli.grant_pro --help` 可用，未知邮箱非零退出
- [x] 1.2 新增 `backend/app/cli/create_redeem_code.py`（code/days/max）；创建后打印 code；与 `RedeemCode` 模型字段一致
- [x] 1.3 Learn：实现 Python CLI 或薄 HTTP 导入路径，覆盖现 `learn:import` / `learn:seed` 行为；用 `LEARN_IMPORT_SECRET` 时失败有明确错误

## 2. Frontend scripts & delete Prisma libs

- [x] 2.1 改写 `frontend/scripts/grant-pro.ts` / `create-redeem-code.ts`（或 package.json 直调）为调用 1.x CLI；`npm run billing:grant-pro` / `billing:create-code` 文档字符串更新
- [x] 2.2 改写 `import-learn.ts` / npm `learn:*` 走 1.3；脚本内无 `@/lib/db` / Prisma
- [x] 2.3 删除 `src/lib/billing/{redeem,grant-pro,events,entitlements}.ts` 与 `src/lib/learn/{from-db,import-articles,rebuild-snapshot,seed-from-ts}.ts`；保留 client-events/limits 与只读 learn
- [x] 2.4 删除无引用的 `src/lib/db.ts`；`rg "@prisma/client|@/lib/db" frontend/src` 无命中

## 3. Docs & verify

- [x] 3.1 更新 `docs/getting-started.md`（及必要时 `database.md` ApiCache 遗留说明）
- [x] 3.2 `cd frontend && npx tsc --noEmit`；backend CLI `--help` / 空跑冒烟
- [x] 3.3 对照 `admin-ops-cli` + 更新后的 `web-runtime-boundaries` 验收

## Workflow follow-up

- 完成后 archive 并 sync 主 specs（`admin-ops-cli` + `web-runtime-boundaries`）。
- 后续：MCP 迁出；可选 drop `ApiCache` migration。
