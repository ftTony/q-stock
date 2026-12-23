# Tasks

## 1. 文档边界

- [x] 1.1 更新 `docs/strategy-backtest-direction.md` 与 PRD `strategy-and-backtest.md`：允许有界规则候选挖掘；写明 **Python 为策略/回测/挖掘唯一计算内核**；仍禁止全市场/ML/排行榜

## 2. P3a — Python 回放引擎 + 证据包 + walk-forward

- [x] 2.1 新增 `services/api/app/strategy/`：规则 JSON 执行与日 K 回放（对标 TS `replay-engine` 行为）；pytest 金样例（可与现有 fixture 对拍）
- [x] 2.2 `ReplayEvidence` 写入回放/lab 成功结果；API/前端报告 UI 展示；旧报告缺字段提示重跑
- [x] 2.3 Python walk-forward（有界折数）+ 结果分栏；单测
- [x] 2.4 Worker：实现策略 replay/lab job drain（替换「未移植」降级日志）；配额/超时；文档勿双 Worker
- [x] 2.5 切换热路径：Next 创建任务后只等 Python 结果；TS `replay-engine` / `run-replay-job` 标 deprecated 或移除出默认 Worker

## 3. P3b — Python 规则候选挖掘 + 实验室控制台

- [x] 3.1 `app/strategy/factors/`：固定目录 + 因子序列与 IC/IR；pytest
- [x] 3.2 挖掘任务持久化 + FastAPI 创建/查询；Worker 串行（宇宙≤50、相关矩阵、决赛名额）
- [x] 3.3 `/strategies` 增加「规则候选」Tab：左配置（区间/宇宙≤50/因子勾选/成本/相关阈值）+ 右排名/矩阵/样本外/不足态；`src/components/strategy/mining/*`；`qt-*` / `wb-shell`；i18n
- [x] 3.4 「采用为规则」确认流 → Strategy CRUD；未确认不进正式列表

## 4. 验收

- [x] 4.1 `services/api` pytest + 前端相关 vitest/typecheck；手测：Python Worker 跑通回放与挖掘、超 50 拒绝、采用须确认

## Workflow follow-up

- 实现：`/openspec-apply-change strategy-lab-evidence-mining`（先 P3a）
- 与已归档/进行中的 `python-worker` 衔接：本变更完成其「策略 replay 完整 Python 化」后续项
- 部署前跑 Prisma migrate（`StrategyMiningJob`）并只启一个 Python Worker
