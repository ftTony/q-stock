# Tasks: adopt-replay-paper-glue

## 1. Adopt → detail context

- [x] 1.1 `rule-candidate-console` 采纳成功：`router.push` 带 `fromMining=1`、symbol、assetType、rangeFrom、rangeTo（日期）
- [x] 1.2 `strategy-detail` 读取 query 预填 symbol / assetType / range；`fromMining` 触发草稿 toast 后 `replace` 去掉 flag
- [x] 1.3 i18n：采纳落地提示键（zh-CN + en，其余可回退）

## 2. Replay finish → drawer

- [x] 2.1 详情页记录本页发起的 `replayId`；当该次回放进入 `done`/`failed` 时自动打开结果抽屉（复用 `replayDrawerOpenKey`）
- [x] 2.2 确认列表点选与 URL `replayId` 深链行为不回归

## 3. Paper draft + shadow empty CTA

- [x] 3.1 审计结果抽屉与 shadow 面板：`writePaperDraft` 在有 `strategyId` 时必写
- [x] 3.2 收紧 shadow 空态文案：强调挂本策略标签；CTA 仍指向预填草稿 / 个股
- [x] 3.3 i18n 空态/CTA 文案更新

## 4. Verify

- [x] 4.1 手测：挖掘采纳 → 详情表单已是挖掘标的/区间 → toast → 回放完成自动开抽屉 → 预填草稿含 strategyId
- [x] 4.2 `npx tsc --noEmit`；相关 eslint 无新增 error
