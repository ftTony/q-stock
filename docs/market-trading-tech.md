# 行情多源与模拟交易 — 技术实现思路

本文整理当前代码中的**行情数据源抽象**与**模拟交易**实现思路，便于后续扩展真实券商下单或新增数据源。

相关代码入口：

| 模块 | 路径 |
|---|---|
| 行情门面 | [`src/lib/market/`](../src/lib/market/) |
| 模拟交易 | [`src/lib/trading/`](../src/lib/trading/) |
| 真实下单扩展点 | [`src/lib/broker/`](../src/lib/broker/) |
| 提醒 / 挂单 Worker | [`backend/app/worker/`](../backend/app/worker/) |

---

## 1. 目标与边界

### 1.1 已实现

- 多行情源统一接入：**长桥 → 富途 → Finnhub**（股票/港股；可 env 调整）；加密默认 **Binance 公共 API → Finnhub**
- 单源失败自动回退到下一源
- 资讯（新闻 / 财报 / 公告）仍走 **Finnhub**
- **模拟交易**（仅做多）：市价 / 限价 / 止损；个股右侧面板 + Portfolio 账户视图
- 真实券商下单预留 `BrokerGateway`，本阶段不接通

### 1.2 不做（本阶段）

- 真实长桥 / 富途下单与持仓同步
- 做空、融资融券
- 浏览器直连券商 API（密钥只在服务端）

---

## 2. 总体架构

```text
Browser / H5
    │  HTTP (/api/* rewrite → /api/v1/*)
    ▼
Next.js (SSR / MCP) ──serverApiFetchJson──► FastAPI
                                              │
                                              ▼
                                    backend/app/services/market
                                      router + providers (Python)
                                      ├ longbridge / futu / finnhub
                                      ├ okx / binance / fuyao
                                      └ ranks / IPO / content
                                              │
                                    Worker (Python) 共用同一套行情
                                      ├ 价格提醒
                                      └ 挂单撮合

未来真实下单 ─·─► @/lib/broker (stub) / FastAPI trading
```

原则：

1. **Live 行情真相在 FastAPI**；Next 不得再 import `lib/market/providers/*`
2. **SSR / MCP** 经 `API_INTERNAL_URL`（默认 `http://127.0.0.1:8000`）拉 ranks/quotes/candles
3. **模拟成交**在 FastAPI trading；Next `lib/trading` 仅保留客户端常量/类型/数学
4. **密钥与签名只在服务端**（Python + 用户 BYOK 存库）
5. **Sitemap** 由 Python worker 预写（DB + ranks + seeds）；Next `seo:sitemap` 仅 ranks+seeds 兜底
6. **Equity ranks** 由 Worker `tick_ranks` 预写 Redis 成品；`/ranks` 优先读缓存（可 stale），再 Futu / popular
7. **Quote WS**：浏览器连 Worker `:3001`；上游优先富途云 Quote WebSocket（报价/指数/盘口/分笔），失败软降级 REST 轮询；K 线仍走 HTTP

---

## 3. 行情多源设计

### 3.1 Provider 接口

定义见 [`src/lib/market/types.ts`](../src/lib/market/types.ts)：

```ts
interface MarketDataProvider {
  id: "longbridge" | "futu" | "finnhub";
  isConfigured(): boolean;
  supports?(assetType: AssetType): boolean;
  getQuote(symbol, assetType): Promise<QuoteWithSource>;
  getQuotes(items): Promise<QuoteWithSource[]>;
  getDailyCandles(...): Promise<OhlcvBar[]>;
  getMonthlyCandles(...): Promise<OhlcvBar[]>;
  searchSymbols(q, assetType): Promise<SearchResult[]>;
}
```

- `supports`：例如富途 / 长桥侧重股票；加密优先 Binance 公共行情（无需 Key）
- `QuoteWithSource` 在标准 `Quote` 上增加可选 `source`，便于排查当前命中哪一路

### 3.2 路由与回退（Python）

实现：[`backend/app/services/market/router.py`](../backend/app/services/market/router.py) + facade。

Next 侧仅保留 HTTP 门面 [`frontend/src/lib/market/index.ts`](../frontend/src/lib/market/index.ts) → `fetchServerQuote` / `fetchServerDailyCandles`（`API_INTERNAL_URL`）。

股票 failover、BYOK、加密优先源等逻辑均在 FastAPI；勿再恢复 Node `providers/` REGISTRY。

### 3.3 符号映射

`AssetType`：`stock`（美股）| `hk`（港股）| `cn`（A 股）| `crypto`。

内部短码约定：

| 类型 | 内部形式 | 示例 |
|---|---|---|
| 美股 | 裸 ticker | `AAPL` |
| 港股 | **5 位补零**，无 `.HK` | `00700` |
| A 股 | 按 provider 映射（长桥/富途/Finnhub） | 如 `600519` |
| 加密 | 基础币种 | `BTC` |

出站再按源映射（仅当 `assetType === "hk"` 才走港股后缀）：

| 源 | 美股 | 港股 | 加密 |
|---|---|---|---|
| Longbridge | `AAPL.US` | `00700.HK` | （另有加密路径） |
| Futu | `US.AAPL` | `HK.00700` | 不支持 |
| Finnhub | `AAPL` | `700.HK` | `BINANCE:BTCUSDT` |
| Binance / OKX | — | — | 交易对 / 合约 ID |

实现：[`src/lib/market/symbols.ts`](../src/lib/market/symbols.ts)、[`src/lib/types.ts`](../src/lib/types.ts)

### 3.4 各 Provider 要点

#### 券商实现（Python）

长桥 / 富途 / Finnhub / Binance / OKX / 扶摇均在 `backend/app/services/market/`。前端 UI 类型见 [`frontend/src/lib/types/market-providers.ts`](../frontend/src/lib/types/market-providers.ts)。

MCP / SSR 基本面（earnings / news metrics）可仍用 [`frontend/src/lib/finnhub/client.ts`](../frontend/src/lib/finnhub/client.ts)；报价与 K 线必须走 FastAPI。

### 3.5 缓存

缓存与限流在 FastAPI / Worker 侧（1GB 主机约束）；Next SSR 用 `unstable_cache` + 短超时软降级。

### 3.6 Next 调用约定

- SSR / MCP：`serverApiFetchJson` / `fetchServerQuote` / `fetchServerDailyCandles` / `fetchServerRankBoards`
- 浏览器：`fetchJson` → rewrite → `/api/v1/*`
- 禁止：`@/lib/market/providers/*`、Node `REGISTRY`

---

## 4. 模拟交易设计

### 4.1 模型（Prisma）

- `PaperAccount`：每用户一账户，初始现金 **$100,000** USD
- `PaperPosition`：`(userId, symbol, assetType)` 唯一；`qty` + `avgCost`
- `PaperOrder`：`side` / `type` / `qty` / `limitPrice?` / `stopPrice?` / `status`

仅做多：卖出数量不可超过可用持仓（含已挂卖单预留）。

### 4.2 撮合规则

| 类型 | 行为 |
|---|---|
| market | 拉 `getQuote`，事务内立即成交 |
| limit | 买：`price <= limit`；卖：`price >= limit` |
| stop | 买：`price >= stop`；卖：`price <= stop` |

- 下单瞬间若已触发，**立即成交**；否则 `pending`，由 Worker 轮询
- 成交价 = 触发时行情价（无滑点模型）
- 买入更新加权均价；卖出减仓，qty→0 删持仓

撮合真相在 FastAPI；Node `orders.ts` 为 stub（误用会 throw）。

### 4.3 API

| 路由 | 作用 |
|---|---|
| `GET/POST /api/v1/trading/account` | 查询；重置 |
| `GET /api/v1/trading/positions` | 持仓 |
| `GET/POST/DELETE /api/v1/trading/orders` | 委托列表 / 下单 / 撤单 |

### 4.4 UI

- 个股页：`TradePanel` 右侧栏（买/卖、类型、数量、挂单撤单）
- Portfolio：现金 / 权益 / 持仓 / 挂单 / 最近成交 / 重置

### 4.5 Worker

同一进程 [`backend/app/worker/`](../backend/app/worker/)：

1. 处理价格提醒邮件
2. 扫描 `pending` 的 limit/stop，命中则 `fillPendingOrder`；资金/持仓不足则 `rejected`
3. 美股收盘窗口内发送自选摘要（[`src/lib/digest/*`](../src/lib/digest/)；`WatchlistDigestLog` 按用户+ET 交易日幂等）

---

## 5. 真实下单扩展点（Phase 2）

[`src/lib/broker/index.ts`](../src/lib/broker/index.ts)：

```ts
interface BrokerGateway {
  id: "longbridge" | "futu";
  isConfigured(): boolean;
  placeOrder(req): Promise<BrokerOrderResult>;
  cancelOrder(id): Promise<void>;
}

getBrokerGateway(): BrokerGateway | null  // 当前恒为 null
```

后续建议：

1. 长桥：`TradeContext` 下单 / 查单
2. 富途：同一套云端 OpenAPI 的 trade 接口（非 OpenD）
3. UI 增加「模拟 / 实盘」开关；实盘路径走 `BrokerGateway`，模拟仍走 `PaperOrder`
4. 不要把用户券商私钥下发到浏览器

---

## 6. 环境变量摘要

```bash
MARKET_DATA_PROVIDERS=longbridge,futu,finnhub,binance

# 用户 BYOK 加密密钥（设置页保存长桥/富途等时需要）
CREDENTIALS_ENCRYPTION_KEY=

# 平台 Finnhub（无长桥/富途时的兜底）
FINNHUB_API_KEY=

# 平台长桥 / 富途兜底（用户 BYOK / OAuth 均优先于 env）
# LONGBRIDGE_OAUTH_CLIENT_ID=   # 用户「去长桥验证」
# LONGBRIDGE_APP_KEY=
# LONGBRIDGE_APP_SECRET=
# LONGBRIDGE_ACCESS_TOKEN=
# FUTU_OAUTH_CLIENT_ID=   # 用户「去富途验证」
# FUTU_ACCESS_TOKEN=      # 无用户 OAuth 时的平台兜底
```

完整说明见 [启动与环境](./getting-started.md) 与仓库根目录 [.env.example](../.env.example)。

---

## 7. 扩展指南（简）

### 新增行情源

1. 在 `backend/app/services/market/` 实现 quote/candles/search（如 `okx.py`）
2. 接入 `router.list_*_providers` 与 `facade` hop
3. 补充符号映射与 env / health 探测
4. 文档更新本页与 `getting-started`（勿再加 Node `providers/`）

### 改优先级

只改 env：`MARKET_DATA_PROVIDERS=futu,longbridge,finnhub`，无需改代码。

### 调试当前命中源

- 看 quote 响应里的 `source` 字段
- 或 `GET /api/health` 的 `providers` / `providerPriority`
- 服务端日志：`[market] quote XXX via longbridge failed: …`

---

## 8. 已知限制

1. 富途 / 长桥搜索能力弱时，搜索可能回退到 Finnhub 或仅返回「精确 ticker」提示
2. 加密行情默认走 **Binance 公共 kline/ticker**（无需 Key）；Finnhub 作为回退；券商源对 crypto 会 `supports=false`
3. 模拟挂单依赖 Worker 轮询间隔（默认约 45s），非交易所级实时撮合
4. 富途 AppKey 模式需妥善保管私钥，勿提交仓库

---

## 9. 相关文档

- [架构说明](./architecture.md)
- [API 参考](./api.md)（含 trading / health）
- [数据库说明](./database.md)（Paper* 表）
- [需求文档](./requirements.md)
- [启动与环境](./getting-started.md)
