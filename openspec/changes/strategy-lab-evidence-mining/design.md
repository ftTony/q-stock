# Design

## Context

见 proposal.md — Why。现状：TS `src/lib/strategy/replay-engine.ts` 做日 K 回放；FastAPI 已有策略 CRUD/replay 任务表；Python Worker（`python-worker`）已跑提醒/纸面撮合，**策略 job 仍降级跳过**。本变更把计算内核收到 Python，与 Worker 对齐。

## Goals / Non-Goals

**Goals:**

- Python：规则执行、回测/回放、证据包、walk-forward、有界因子挖掘
- 回放/报告展示证据包；walk-forward 有界串行
- 挖掘：固定目录 + 有界宇宙 + 排名/相关/候选草稿 → 人工采用
- 挖掘控制台：实验室内嵌 Tab（左配置 / 右结果），`qt-*` / `wb-shell`
- Worker 认领任务；HTTP 只 enqueue + 读结果

**Non-Goals:**

- 全市场扫、遗传/贝叶斯优化、ML 选股、收益排行榜
- 自定义因子脚本 IDE、TSP 全站导航 / 因子库页 / 深蓝皮肤复刻
- 独立 mining 路由（本期选实验室内嵌）
- 实盘自动交易；Tick/L2；Celery/Kafka
- 在 Next/TS 继续扩展 `replay-engine` 作为主引擎

## Decisions

1. **Python 包位置：`services/api/app/strategy/`**  
   - `engine/`：规则 JSON → 信号/成交序列（对标现 TS replay，长只日 K 教育向）  
   - `factors/`：固定目录与 IC/IR  
   - `jobs/`：回放、lab、walk-forward、mining 的执行入口  
   - Worker `loop` 调用 `jobs.drain_*`；与 `app/api/v1/strategies.py` 共用模型  
   - **备选**：独立 `services/strategy` — 否（小机与 API 共享 DB/行情 facade，同包更省）

2. **契约**  
   前端继续提交结构化 `rules` JSON（与现模板一致）；Python 为唯一执行方。`rules-to-python.ts` 保持「可读导出、不执行」。数值结果 JSON schema 版本化（含 `evidence`）。

3. **分期**  
   - **P3a**：Python 回放引擎 parity + evidence + walk-forward；Worker 接管 replay/lab drain；TS 引擎标 deprecated  
   - **P3b**：Python 挖掘 + UI + 候选采用  
   同一 change，tasks 分阶段。

4. **宇宙上限**  
   硬顶 **50**；`RULE_MINING_MAX_SYMBOLS`。

5. **因子目录**  
   Python 常量目录；用 pandas/numpy（或已有栈）算序列；不引入用户脚本运行时。优先标准库+已有依赖，避免为挖掘再装重型 quant 全家桶（若需 polars 须单独评估内存）。

6. **IC/IR**  
   日频因子 vs 次日收益；相关方法实现时写死并进证据；样本不足 → `insufficient`。

7. **候选规则**  
   入选 → 草稿 rules JSON → 用户确认后 `Strategy` CRUD。

8. **存储**  
   扩展 `StrategyReplay` / lab report JSON；挖掘用 LabReport kind 或新表（实现二选一写进 tasks）。

9. **小机**  
   单 Worker 串行；超时与日配额；禁止 API 进程内同步跑挖掘。

10. **挖掘控制台 IA（已确认）**  
    - `/strategies` 增加 Tab「规则候选」，与模板 / 我的 / 历史并列。  
    - **左栏**（约 260–320px）：区间、宇宙（自选/小篮子，硬顶 50）、频率（本期日 K）、因子目录勾选、成本与相关阈值/决赛名额、主 CTA「发现」。  
    - **右栏**：上因子排名表；下相关矩阵 + 样本外；入选 → 候选草稿 → 确认采用才进「我的策略」。  
    - 组件：`src/components/strategy/mining/*`；实验室页只编排 Tab。  
    - 视觉：直角、hairline、`tabular-nums`、涨跌色跟用户设置；空态/样本不足一句说明 + 下一步。  
    - **备选否决**：独立 `/strategies/mining`、策略详情抽屉（空间不够）。

## Risks / Trade-offs

- [迁移期双结果不一致] → P3a 用金样例对拍 TS vs Python，再切流量  
- [用户把 IC 当荐股] → 教育文案；无排行榜主标题  
- [Python 内存] → 有界宇宙/折数；流式按标的处理  
- [与旧非目标冲突] → 修订 direction/PRD 措辞  

## Migration Plan

1. 落地 Python 引擎 + Worker drain；API 创建任务不变。  
2. 对拍通过后，默认只跑 Python；TS `runStrategyReplayJob` 保留开关或删除热路径。  
3. 旧回放无 evidence：UI 提示重跑。  
回滚：Worker 暂跳过 strategy drain + 临时 `worker` 旁路（不推荐长期）。

## Open Questions

无（Python 同包、宇宙 50、P3a→P3b、实验室内嵌控制台已定）。
