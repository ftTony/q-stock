# 纸面多币种钱包与显式换汇设计

## Intent

让跨市场纸面交易的**现金约束像真的**：美股扣 USD、港股扣 HKD、A 股扣 CNY、加密扣 USDT；没有对应币种余额就不能成交。用户通过**显式换汇**（可先融资再兑）取得交易币，而不是静默用单一美元池混扣。

服务对象：学习型投研终端的模拟盘用户（看盘 → 分析 → 模拟 → 复盘）。目标是过程纪律与可复盘的资金口径，不是券商多账户 OMS。

## Approaches

1. **按市场拆帐户（未采用）**：US / HK / CN / Crypto 各开帐户。隔离最强，但与现有 cash/margin 组合爆炸，UI/风控/重置/复盘成本高，且机构边界已将多账户 OMS 标为非目标。
2. **一帐户多币种钱包 + 显式换汇（采用）**：保留 cash / margin 两本账；每本账下挂多币种现金钱包；下单只扣标的计价币；换汇单独动作；保证金只借 USD，允许「借 USD → 显式换汇 → 再买」。
3. **维持单币 USD（未采用）**：实现最简单，但跨市场资金约束失真，与本次目标冲突。

## Goals

- 下单扣款/回款使用**标的计价币**钱包；计价币不足则拒单，并引导换汇（不自动兑）。
- cash 与 margin **各自**维护一套多币种钱包，互不串账。
- 换汇显式、可审计；使用**日频教学汇率**，成交价可复盘。
- 保证金**只借 USD**；非美元需求走「先融资（USD）再兑」。
- 组合总览以报表币（默认 USD）折算展示权益；持仓成本与成交仍记原生币。
- 小机友好：汇率日更预计算/缓存；请求路径不风暴拉外部牌价。

## Non-goals

- 不按市场拆独立「港股帐户 / 美股帐户」。
- 不做实时/盯市外汇牌价；不做自由任意货币对做市。
- 不按非 USD 币种借款或计息。
- 不自动换汇、不静默跨币种扣款。
- 不接真券商多币种结算/托管；不引入完整总账/清算引擎。
- 本设计不改富途云端模拟对接（仍可后置对齐）。

## Anti-goals

- 用户「点了买入却从别的币种悄悄扣了钱」——失败。
- 复盘对不上换汇日与汇率来源——失败。
- 为多币种把 Portfolio/下单主路径做成多帐户切换迷宫——失败。

## Constraints

- 现有模型：`PaperAccount` 按 `(userId, accountType)` 唯一；`cashBalance` + 单字段 `currency`（默认 USD）；持仓/订单带 `accountType`。
- `AssetType`：`stock` | `hk` | `cn` | `crypto` —— 用作计价币映射主依据。
- 生产 1GB/1 核：汇率表日更；热路径读本地/DB 当日价，失败用最近可用教学价或明确拒兑。
- 单文件 &lt;500 行；入口薄、钱包/换汇/计价币映射分模块。
- 遵守「规则 → 模拟 → 复盘」闭环；文案中性、不荐股。

## Confirmed decisions

| 项 | 决定 |
|---|---|
| 帐户形态 | B：一本账（cash/margin）+ 多币种钱包 |
| 优先目标 | 跨市场买入时现金约束真实 |
| 换汇 | 显式；下单不代兑 |
| 汇率 | 日频教学汇率，可追溯 |
| 钱包范围 | cash 与 margin 都上多币种 |
| 借款 | 只借 USD |
| 保证金买非美 | 允许先融资（USD）再显式换汇，再下单 |
| 外币→USD 后还款 | **不自动还借**：USD 只入钱包；还款为单独动作 | 资金动作可审计、步骤透明 |

## Builder calls（未再问产品）

| 项 | 决定 | 理由 |
|---|---|---|
| v1 币种 | `USD`, `HKD`, `CNY`, `USDT` | 对应用户点名的四市场 |
| 计价币映射 | `stock→USD`, `hk→HKD`, `cn→CNY`, `crypto→USDT` | 与现有 AssetType 对齐；例外标的后置 |
| 换汇路径 | 只经由 **USD 中心**（USD↔HKD / USD↔CNY / USD↔USDT） | 教学清晰，避免交叉盘矩阵 |
| 点差/手续费 | v1 **零点差**；按教学中间价成交 | 先把约束做对；费用可后加 |
| 报表币 | 帐户 `reportingCurrency` 默认 `USD`；权益/风控百分比按此折算 | 与现有 USD 心智一致 |
| USDT 教学价 | 对 USD 日频接近 1，仍走同一汇率表（可非严格 1） | 统一管线，不为 USDT 开特例分支 |
| 种子资金 | 开户/重置：仅 USD 钱包 = `INITIAL_CASH`（10万）；其余币种 0 | 强迫显式换汇 |
| 迁移 | 现有 `cashBalance` 视为该账 USD 钱包；其它币种建 0 余额行 | 不停服可迁 |
| 换汇与融资顺序 | 换汇 API 在 margin 账可按需增加 USD 借款（受现有购买力/风控），再扣 USD、入目标币；下单 API 仍只看目标币余额 | 落实「先融资再兑」且保持下单无静默兑 |
| 利息 | 仍仅对 `borrowedBalance`（USD）按现有 APR 计息 | 与只借 USD 一致 |
| 汇率日界 | `asOfDate` 按 **UTC 日历日** | 避免按交易所切日导致同一用户多套「当日价」 |
| 缺当日价 | 取 `asOfDate ≤ 今天` 的**最近一条**教学价，成交与流水写入实际 `rateAsOf`；若全无则**拒兑** | 可复盘且不静默瞎价 |
| 购买力不足时的换汇 | **整笔拒绝**，不部分成交 | 与下单「不足则拒」一致 |
| 权益/敞口口径 | `equity`、gross、buying power 一律先折成 **reportingCurrency（USD）** 再套用现有 `MARGIN_LEVERAGE` | 多币持仓与钱包才能和只借 USD 共用一公式 |

## Data model

```text
PaperAccount (cash | margin)          // 仍按 userId+accountType
  reportingCurrency = USD
  borrowedBalance   = USD only        // margin
  interestAccrued   = USD
  // cashBalance: 迁移后废弃或仅作 USD 钱包的兼容镜像（实现时二选一，推荐废弃读路径改钱包）

PaperCashWallet
  accountId + currency  unique
  balance

PaperFxRate                           // 日频教学价
  base, quote, rate, asOfDate, source

PaperFxConversion                     // 换汇流水（复盘）
  accountId, from, to, fromAmount, toAmount
  rate, rateAsOf, borrowedUsdDelta?, createdAt
```

下单/成交：`applyFill` 读写 **计价币钱包**，不再直接改单一 `cashBalance`。  
卖出回款进入同一计价币钱包。

## Core flows

### 显式换汇（含先融资再兑）

```text
User: FX USD -> HKD amount
  |
  v
Resolve teaching rate for UTC/account date
  |
  v
[margin only] if USD wallet < need:
    borrowDelta = need - usdWallet (capped by buying power)
    borrowedBalance += borrowDelta
    usdWallet += borrowDelta
  |
  v
Debit USD wallet, credit HKD wallet
Write PaperFxConversion
```

现金帐：USD 不足则拒兑（不能借）。

外币 → USD：只贷记 USD 钱包，**不**自动冲减 `borrowedBalance`。保证金还款是独立动作（扣 USD 钱包、减借款）。

### 下单买入

```text
Resolve quoteCurrency(assetType)
if wallet[quoteCurrency] < notional -> reject INSUFFICIENT_CURRENCY
   (message points to FX; no auto convert)
else debit quoteCurrency wallet; update position
```

保证金买美股：仍可在 **USD** 上「现金不足则借」；买港股/A/加密：**不允许**直接借 HKD/CNY/USDT。

### 组合展示

- 钱包列表：各币种余额（原生）。
- 权益 / 仓位占比 / 日亏熔断：持仓市值与非报表币现金按**当日教学汇率**折成报表币。
- 持仓表成本价、成交价保持原生币；可选旁注报表币。

## API / UI（产品形态）

- `GET` 帐户：返回 wallets[]、borrowed（USD）、reportingCurrency、折算权益。
- `POST` 换汇：from/to/amount（或 toAmount）；margin 可返回 `borrowedUsdDelta`。
- `POST` 还款（margin）：从 USD 钱包扣款，减少 `borrowedBalance`（及按现有规则处理利息口径）；与换汇分离。
- 交易票面：展示**本标的计价币**可用余额；不足时 CTA「去换汇」，不静默兑。
- Portfolio / 帐户条：多币种余额摘要 + 换汇入口 +（margin）还款入口；不引入「切换市场帐户」。

## Risks

- 风控百分比依赖汇率：教学价跳变会导致权益抖动——接受为教学特性；rate 变更需有 asOf。
- 「换汇时借款」与「下单时借款」两处购买力计算必须共用同一套额度公式，避免超借。
- CN 标的在海外产品叙事中敏感：钱包支持 CNY 不等于开拓内地获客；合规文案保持现有边界。

## Left to the builder

- `cashBalance` 列保留作废弃镜像 vs migration 删除的具体步骤。
- 教学汇率种子数据来源（静态表 + 可选 cron 刷新）与 `source` 字符串约定。
- 购买力在「仅 USD 借款 + 多币资产」下的精确公式实现细节（须与现有 `MARGIN_LEVERAGE` 行为兼容并单测）。
- i18n 文案与换汇面板具体布局（遵循 qt/aw 与交易 UI 规范）。
- 是否在订单 `riskSnapshot` 中写入 quoteCurrency / wallet 快照字段名。
