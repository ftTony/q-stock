# Proposal

## Why

桌面个股工作台在行情凭证跑马灯消失后，顶栏中区显得空旷。需要一条有上限的「最近访问」标的条填满中区，且不得演变成多标的行情订阅或无限开票浏览器。

## What Changes

- 桌面个股顶栏（`SymbolWorkbenchTopbar`）中区增加最近标的页签（本地 LRU，上限 8）
- 凭证跑马灯可见时：页签与跑马灯约各占中区 50%；不可见时页签占满中区
- 页签仅展示 ticker 身份并支持跳转/关闭；**不**订阅非当前标的行情推送或批量轮询
- 仅 Web 桌面；H5 与非个股主壳顶栏不改

## Capabilities

### New Capabilities

- `symbol-recent-tabs`: 桌面个股顶栏最近访问标的条的布局、持久化、导航与性能边界

### Modified Capabilities

- （无；`openspec/specs/` 尚无相关主规格）

## Impact

- 前端：`symbol-workbench-topbar`、`MarketCredentialsPrompt` 可见性抽取、新 recent 存储与 UI
- 无后端 API / Worker / 行情订阅协议变更
- 小机：顶栏路径零多标的行情 I/O
