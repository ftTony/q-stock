# Tasks

## 1. Python catalog + series

- [x] 1.1 按 design 扩展 `catalog.py`（group、defaultSelected、~32 因子）并加 `NOTICE`/模块头归属；`pytest` 断言目录长度与默认勾选个数
- [x] 1.2 TDD：为 `qlib_roc*`、`qlib_kmid`/`klen`、`qlib_std*`、`vol_rel_*`、`qlib_corr20`、位置类写失败用例后实现 `series.py`（可拆 `series_qlib.py`）；stdlib only；相关测试通过
- [x] 1.3 `RULE_MINING_MAX_FACTORS=20`：创建 API 与 `mining_tick` 双检；超额拒绝；扩展 `_draft_rules_from_factor` 前缀；验证创建失败路径与默认因子挖掘仍成功

## 2. 控制台 UI + i18n

- [x] 2.1 catalog 类型带上 `group`/`defaultSelected`；左栏按组渲染，默认勾选读服务端字段；勾选计数与上限拦截（toast）；单文件超 500 则拆分组组件
- [x] 2.2 补齐 zh-CN/en（及其他 locale 英文回退）`miningGroup_*` / `miningFactor_*`；浏览器打开规则候选可见分组与默认少选

## 3. 验证

- [x] 3.1 跑 `pytest` 因子相关测试；手动或 API：勾选 ≤20 创建成功、>20 被拒；确认侧栏无全选默认

## Workflow follow-up

- 实现前可先 `/openspec-write-plan`，再 `/openspec-apply-change` 或 executing-plans
- 完成后 archive 并视需要 sync 主 specs
