# Research revisit loop (calendar) — design

**Status:** Approved 2027-01-02  
**Slice:** Brand P0「研究卡片」日历回访；不做条件摘要 / Push / AI 版本对比。

## Intent

用户写下研究假设后，能设复查日；到期时在自选页看到入口，点回原标的 Plan 栏研究卡，形成「记下 → 到点回来 → 再看一眼」。

## Goals

1. Plan 栏研究卡可读写 `reviewAt`（**日期粒度**，可清空）。
2. 可删除研究卡（接已有 `DELETE /api/research-cards`）。
3. 自选页「待复查」条：仅展示 `reviewAt` 已到或逾期的卡；可展开列表并深链到个股。
4. 深链 `?plan=research`：打开 Plan（桌面 rail / 移动 plan 页）并展开研究卡。

## Non-goals

- 新闻 / 价格 / 观察条件触发摘要  
- 邮件或 Push 提醒  
- AI 分析版本 diff  
- 独立 `/research` 路由或 CMS  

## Anti-goals

- 倒计时、恐惧、错失机会文案  
- 无到期卡时仍展示「成功态」假列表  

## Approaches considered

| | 做法 | 取舍 |
|---|---|---|
| **A（已选）** | 日历：`reviewAt` + 自选待复查 + 深链 | 快、可验收；无「有变化」主动召回 |
| B | A + 条件/行情变化摘要 | 贴品牌主文案，范围大 |
| C | B + AI 版本对比 | 闭环最完整，依赖引用质量 |

## Defaults (approved by silence on clarifications)

- 待复查入口：**自选页**（`/[locale]/watchlist`）  
- 复查粒度：**日期**（UI `type="date"`；写入 ISO 日期对应 UTC 00:00；清空传 `reviewAt: null`）  
- 到期判定：前端对 `GET /api/research-cards` 列表过滤（`reviewAt` 的日历日 ≤ 用户本地今天）；不新增 `due=` API（YAGNI）

## UX sketch

```text
Plan 栏研究卡（展开）
  [四字段…]
  复查日期 [yyyy-mm-dd] [清除]
  [保存]  [删除]

自选页（有到期时）
  待复查 · N  ▾
    SYMBOL  逾期 / 今天 · 摘要 → /symbol/{assetType}/{symbol}?plan=research
（无到期时不渲染该条）
```

## Constraints

- 沿用现有配额：Free 1 张 / Pro 更高；无独立「复查」计费。  
- 文案中性、学习向；与 `researchCard` i18n 命名空间扩展。  
- 深链不改动交易/AI dock 优先级：打开 Plan 并关掉冲突表面（沿用 `openPlan`）。

## Builder calls

- 摘要优先 `whyWatch`，空则 `question`，再空则仅代码。  
- 排序：逾期更久优先，其次今天，同组按 `reviewAt` 升序。  
- 删除成功后清空表单并收起；待复查列表随 query invalidate 更新。
