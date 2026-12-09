# Proposal

## Why

桌面个股右栏闭环在两处断开：首跑导览「下单」只切到计划 Tab，未打开模拟下单入口；复盘「修正规则」只回计划绑定，并未进入可改规则的实验室。用户学到错误模型，复盘后也无法真正改规则。

## What Changes

- 首跑导览第二步：准备动作改为打开模拟下单 Dock（`onRequestOrder`）；spotlight 仍对准 `[data-tour="rail-order"]`（报价条交易按钮）。指数无下单能力时跳过该步。
- 复盘「修正规则」：有绑定或本标的最近带标签策略 → 进入 `/strategies/[id]` 编辑；否则回到右栏计划选/绑规则。脚注文案与行为对齐。
- **非目标**：H5 底栏重排、个股页内嵌版本 diff、「开新版本」独立 API。

## Capabilities

### New Capabilities

- `symbol-rail-loop`: 右栏导览下单准备与复盘修正规则跳转行为

### Modified Capabilities

- （无；`openspec/specs/` 暂无既有能力可改）

## Impact

- `symbol-order-rail.tsx`、`symbol-rail-guide.tsx`、`symbol-review-rail.tsx`
- `messages/zh-CN.json`、`messages/en.json`（`symbolRail` 脚注/文案）
- 无 API / schema 变更
