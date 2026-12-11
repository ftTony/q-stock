# Tasks

## 1. Wiring & i18n

- [x] 1.1 在 `portfolio/page.tsx` 接入 `useModifyOrder`，向 paper section 传入 `onModifyOrder`（与现有 `onCancelOrder` 对称）；验证改单 mutation 可被调用且 invalidate 后 pending 列表刷新
- [x] 1.2 补充/复用 i18n：改单、保存、放弃、失败、查看更多（优先复用 `trading.deskModify*`）；验证 zh-CN / en 键齐全且页面无 missing message

## 2. Pending table + amend

- [x] 2.1 抽出 `portfolio-pending-orders.tsx`：表格列（标的 / 方向色 / 类型 / 量 / 价 / 操作）；空态；验证有挂单时行完整、无挂单时仅空文案
- [x] 2.2 实现改单交互（对齐 `TradeDeskPendingRow`：qty + limit/stop；市价仅 qty；校验与失败提示）；验证合法提交走 PATCH、非法输入不发请求、失败留在编辑态
- [x] 2.3 保留撤单按钮并接现有 `onCancelOrder`；验证撤单后行消失

## 3. Fills table + more link

- [x] 3.1 抽出 `portfolio-recent-fills.tsx`：表格（标的 / 方向色 / 量 / 成交价 / 时间）；保持有界条数；验证列与空态
- [x] 3.2 成交表底部分页（无「查看更多」）；验证多页可翻、单页无 pager、不新增 `/orders` 路由

## 4. Orchestration & verify

- [x] 4.1 `portfolio-paper-section` 改为编排上述子组件；确认相关 `src/**/*.{ts,tsx}` 均 &lt;500 行
- [x] 4.2 手测：挂单改单/撤单、成交表、空态、更多链接；跑相关 lint / 既有 trading 单测若有触及

## Workflow follow-up

- 用户确认实现后：`openspec-write-plan`（可选）或直接 apply / executing-plans
- 完成后 archive 并 sync specs
