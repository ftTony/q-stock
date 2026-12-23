# Design

## Context

现有条件由 `src/lib/strategy/rules.ts` 的 discriminated union 定义；回放真相在 `services/api/app/strategy/engine/replay.py`（entry AND、exit OR）。Blocks UI 分散在 `strategy-rules-editor`（ENTRY/EXIT 列表）、`strategy-rules-block-edit-modal`、`strategy-rules-sentence`、`defaultClause`。挖掘采纳见 `mining_tick._draft_rules_from_factor`。动机见 proposal.md。

## Goals / Non-Goals

**Goals:**

- 三类新条件前后端语义一致，可单测
- 编辑器可添加/编辑/摘要；采纳草稿映射忠实
- 保持单文件 &lt;500 行：modal/sentence 若膨胀则按类型拆 sibling

**Non-Goals:**

- 不扩展挖掘因子目录；不引入自定义表达式
- 不改策略详情整页为图二仪表盘
- 不复活已弃用的 TS `replay-engine` 作为真相源（若仍有镜像校验，仅同步或标明废弃）

## Decisions

1. **Schema 形状**  
   - `rsi_threshold`: `{ period, level, op: gt|lt|cross_up|cross_down }`  
   - `momentum_pct`: `{ lookback, pct, op: gt|lt }`，pct 为百分点（如 2 = +2%）  
   - `drawdown_from_high`: `{ lookback, pct }`，自窗口最高价回撤 ≥ pct%  
   备选曾考虑只用 state 阈值、无 cross：拒绝，因与 `ma_cross` 事件语义不对齐且难写「上穿 30」类教育规则。

2. **RSI 算法**  
   使用 Wilder 平滑 RSI（与常见教学一致）；首段用 SMA 种子。备选 EMA-only：拒绝，避免与挖掘侧 RSI 系列口径大漂移——实现时复用/对齐 `factors` 包中 RSI 计算或抽共享 helper。

3. **Entry vs Exit 列表**  
   三类均进 ENTRY 与 EXIT；`drawdown_from_high` 默认更适合 exit，但允许 entry 以便组合过滤。备选仅 exit：拒绝，规格要求对称可选。

4. **采纳默认**  
   - `rsi_*` → entry `rsi_threshold` period=因子, level=30, op=`cross_up`；exit `rsi_threshold` level=70, op=`cross_down`（或 hold_bars 辅出——优先双 RSI）  
   - `mom_*` / `qlib_roc*` → entry `momentum_pct` lookback=因子, pct=0, op=`gt`；exit 对称 `lt`  
   - `pct_from_high_*` → exit `drawdown_from_high` lookback=因子, pct=8；entry 可用 `break_high` 或同 lookback 的动量——优先 entry `momentum_pct`/`break_high` 保持简单：entry `break_high` lookback，exit `drawdown_from_high`  
   记录于 tasks，实现以可测草稿为准。

5. **小机**  
   判定仍在回放 Worker/API 作业内 O(n·clauses)；无请求路径全市场扫描。RSI 预计算可按 bars 一次扫过，避免每 clause 重复 Wilder。

6. **文件拆分**  
   若 `strategy-rules-block-edit-modal.tsx` 或 `replay.py` 将超 500 行：抽出 `clause-fields-*.tsx` / `replay_clauses.py` sibling，入口保持编排。

## Risks / Trade-offs

- [RSI 与挖掘序列口径微差] → 抽共享或对照单测；文案标明教育回放  
- [旧策略 JSON 无新类型] → 向后兼容；仅新规则使用  
- [Entry AND 过严] → 文档/默认草稿保持单条件入场为主  
- [cross_up 在缺失 prev RSI 时] → 与 ma_cross 相同，样本不足 false

## Migration Plan

- 纯加性 schema；无需数据迁移  
- 部署顺序：先 API/Worker 引擎 + 测试，再前端编辑器，最后改采纳映射  
- 回滚：前端隐藏新类型 + 引擎忽略未知类型会失败——故回滚需前后端同版本

## Open Questions

- 无（默认采纳参数已在 Decisions §4 钉死，实现中可微调数值但不改类型映射）
