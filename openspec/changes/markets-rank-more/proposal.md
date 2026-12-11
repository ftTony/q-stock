# Proposal

> **Cancelled (2026-12-11)** — 产品决定不保留「榜单更多」深页；行情页三榜一瞥即可，深扫交给行业/同行列表。实现已从代码撤回。

## Why

行情页三榜是「一瞥」；点「更多」后需要一张**以扫榜为主任务**的深页，而不是第二个迷你行情站或纯跳板。现有 `/markets/ranks` 仅有骨架，缺筛选/排序、URL 同步、降级说明与清晰非目标。

## What Changes

- 定稿 **单榜深页**产品：主任务=扫完当前榜再进个股。
- 强化：市场 × 榜种芯片与 URL 同步；列排序（价/涨跌额/涨跌幅）；条数 30→上限 50；降级/空态文案。
- 复用现有榜表列（代码、价、涨跌额、涨跌幅、操作）；行进个股，操作列不抢主点击。
- 非目标：行业热力二套、新闻/AI 挂榜、荐股叙事、全市场选股器。

## Capabilities

### New Capabilities

- `markets-rank-detail`: 行情榜「更多」深页（扫榜优先）

### Modified Capabilities

- （无）

## Impact

- 前端：`markets-rank-detail`、可选轻量排序/筛选 UI；`/markets/ranks` metadata
- API：沿用 `/api/ranks`（limit≤50）；不新增重请求
- 小机：单榜单次拉取；禁止页内扇出多源
