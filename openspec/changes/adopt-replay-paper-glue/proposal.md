# Proposal

## Why

规则候选「采纳」后能进策略详情，但回放表单仍默认 AAPL/两年区间，完成回放后要再点列表才开抽屉，纸上草稿虽可带 `strategyId` 却依赖用户记得挂标签——闭环断在段间粘合，不是缺能力。

## What Changes

- **采纳携带上下文**：采纳成功跳转详情时带上挖掘用的 `symbol` / `assetType` / 区间（query 或等价短时上下文），详情页回放表单用其预填（可改）。
- **落地轻提示**：采纳进入详情后 toast/短文案提示「草稿规则，确认积木后再回放」（不强制向导条）。
- **回放完成自动开结果抽屉**：本页发起的回放进入 `done`/`failed` 时自动打开结果抽屉（与点列表同抽屉）。
- **纸上草稿默认挂策略**：结果抽屉「预填模拟草稿」始终写入当前 `strategyId`；对照空态 CTA 文案强调「挂本策略标签」再下单。
- **非目标**：顶栏三步进度条、未保存拦截、漏做跳 K 线日、新 Worker/重算。

## Capabilities

### New Capabilities

- `strategy-loop-glue`: 采纳 → 详情回放预填 → 完成自动开抽屉 → 纸上草稿打标 的段间粘合行为

### Modified Capabilities

- `strategy-replay-shadow`: 空态/预填路径明确要求草稿带 `strategyId`，文案引导挂本策略标签

## Impact

- Frontend: `rule-candidate-console` 跳转 URL；`strategy-detail` 读 query 预填；回放完成开抽屉；shadow/drawer CTA 与 `writePaperDraft`
- API: 无必须变更（采纳响应已有 strategy id；挖掘 config 已有 symbol/区间，可由前端自带）
- 小机：无新增重请求；仍一次有界 orders 查询做对照
