# Tasks

## 1. Recent storage (TDD)

- [x] 1.1 新增 `src/lib/symbol/recent-symbols.ts`：LRU push/remove/list、cap 8、`localStorage` key `qstock.recentSymbols.v1`；模块零 fetch。配套单测覆盖 cap、去重提前、remove；`vitest` 相关用例通过
- [x] 1.2 提供可订阅的读取 API（轻量 store 或 listeners），同 identity 重复 push 不触发无意义 notify；单测或行为断言通过

## 2. Credentials visibility hook

- [x] 2.1 抽出与 `MarketCredentialsPrompt` 相同的可见性 hook，prompt 改用该 hook；行为与现网一致（路径排除、dismiss、未登录/无 Key）
- [x] 2.2 topbar 可消费同一 `promptVisible` 切 50/50 vs 全宽，且不重复发起第二套无关凭证请求

## 3. Desktop UI wiring

- [x] 3.1 实现 `src/components/symbol/page/symbol-recent-tabs.tsx`：ticker、active、close、横滑；不接 quote hooks
- [x] 3.2 接入 `SymbolWorkbenchTopbar`：页签 + 跑马灯布局；补 close 等 i18n
- [x] 3.3 个股桌面路径 mount 时写入 recent；切换标的可观察到列表更新

## 4. Verification

- [x] 4.1 跑相关单测；确认文件 &lt;500 行；手工/代码审：页签组件无 `useQuoteChannels` / 批量 quotes
- [x] 4.2 对照 spec 场景：空列表、半宽、全宽、关当前页签留页

## 5. Context menu

- [x] 5.1 扩展 recent 存储：label / move / dismissOthers + 单测
- [x] 5.2 右键 portal 菜单：重命名、复制代码、左移/右移、关闭、关闭其他；项目 `qt/aw` 直角风格

## Workflow follow-up

- 实现完成后按需 archive `symbol-recent-tabs` 并 sync 主规格
