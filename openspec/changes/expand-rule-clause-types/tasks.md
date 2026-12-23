# Tasks

## 1. Schema + engine (TDD)

- [x] 1.1 在 `rules.ts` 增加 `rsi_threshold` / `momentum_pct` / `drawdown_from_high` 并补 Zod 边界单测（或既有 parse 测试）
- [x] 1.2 为 RSI / momentum / drawdown 写 pytest（样本不足 → false；典型触发 true），再实现 `replay.py` 判定（可抽 `replay_clauses.py` 若文件将超 500 行）
- [x] 1.3 对齐 RSI 与 factors 包口径（共享 helper 或对照断言）

## 2. Frontend editor

- [x] 2.1 更新 `defaultClause`、`ENTRY_TYPES` / `EXIT_TYPES`
- [x] 2.2 `strategy-rules-block-edit-modal` 表单字段；必要时拆 `clause-fields-*.tsx`
- [x] 2.3 `strategy-rules-sentence`（及摘要相关）中性文案
- [x] 2.4 i18n：`clauseType_*` 与参数标签（至少 zh-CN / en，其余 locale 同步键）

## 3. Mining adopt

- [x] 3.1 改 `_draft_rules_from_factor` 映射（见 design §4）；pytest 覆盖 rsi / mom / pct_from_high
- [x] 3.2 确认采用后的草稿在编辑器可打开、可回放

## 4. Verification

- [x] 4.1 跑相关 pytest + 前端类型检查（触及文件）
- [x] 4.2 手验：Blocks 下拉添加三类条件 → 保存 → 回放；挖掘采用 RSI 草稿含 `rsi_threshold`
- [x] 4.3 确认触及的 `src/**/*.{ts,tsx}` 均 &lt;500 行
