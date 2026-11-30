# 纸面每日权益快照与日历设计（短）

## Intent

在资产概览用**日历**回看模拟现金帐的日 / 周 / 年盈亏。格子数据来自**每日权益快照**，不是现价临时推算。

## Approaches

1. **仅打开页补写（未采用）**：无人访问的日子缺档。  
2. **cron 主写 + 打开页补漏（采用）**：可复盘；补漏防漏日。  
3. **每次成交写快照（未采用）**：写放大、同日多点难定义「日终」。

## Confirmed

| 项 | 决定 |
|---|---|
| 数据 | 每日权益快照 |
| 写入 | Worker/cron 主写；打开 `/portfolio` 时补漏当日（及缺的昨日） |
| 帐本 | **仅 cash** |
| 日界 | **UTC 日历日**（与教学汇率一致） |
| 布局 | 权益三格**正下方**放日历；标的盈亏/仓位图保留在下 |
| 日盈亏 | `equity(asOf) − equity(prevAsOf)`；无前日则显示「—」或仅权益 |
| 周/年 | 由日快照加总日盈亏（周=该 ISO 周 UTC；年=日历年） |

## Snapshot row

`PaperEquitySnapshot`：`userId + accountType(cash) + asOfDate` 唯一；字段至少：

- `equity`（报表币 USD）  
- `cashUsd`（多币种钱包折算）  
- `positionsValueUsd`  
- `borrowedUsd`（现金帐恒为 0，保留列便于以后）  
- `source`：`cron` | `page_backfill`

## Cron

挂在现有 worker 节奏上：每日 UTC 00:05 左右扫描有纸面帐户的用户，对**昨日** upsert 快照（用当时市值重估；无报价则用成本近似并 `source` 可带 note，或跳过持仓定价用 avgCost——**builder call：持仓用 mark 价优先，失败回退 avgCost**）。单机 1G：分批 `take`，禁止一次拉全站持仓进内存。

## Page backfill

打开资产页：若缺**今日**快照则写入当前权益；若缺**昨日**且 cron 未跑到，用当前权益补昨日仅当「昨日从未有快照且用户今日首次访问」——更稳妥：**只补今日**；昨日交给 cron。  

**Ruling in design:** 页面只补**当日**快照；历史日仅 cron。避免用「今天的市值」冒充昨天收盘。

## UI

- 月历：每日格显示日盈亏着色（涨/跌/平/无数据）；顶栏切换 **日汇总 | 周 | 年** 数字条（本月/本周/本年净盈亏）。  
- 点某日：侧旁或格下显示该日 `equity / cash / 仓位市值` 与较前日变化。  
- 文案中性；不荐股。

## Non-goals

- 保证金帐快照、实时分钟曲线、税务报表、用快照做营销年化。

## Left to builder

- Worker 挂载点（独立脚本 vs 并入 `price-alerts` 日任务）。  
- 月历组件拆分文件（&lt;500 行）。  
- i18n 键名。
