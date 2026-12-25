# Q-Stock 架构说明

本文描述**当前架构**。仓库按 **`frontend/`（Next.js）+ `backend/`（FastAPI + uv）** 分目录。主路径业务 API 在 FastAPI + Redis；Next 仅白名单 API。完整演进见 [python-backend-microservices.md](./python-backend-microservices.md)；**要不要拆服务**见 [service-split-decision.md](./service-split-decision.md)。

## 1. 总体架构

```text
┌──────────────────────────────────────────────────────────┐
│  Browser / H5 (locale + AppShell / 可折叠侧栏 / 底栏)     │
└────────────────────────────┬─────────────────────────────┘
                             │ HTTP (same-origin)
              ┌──────────────┼──────────────────┐
              ▼              ▼                  ▼
     Next rewrite      Next BFF 残余       Auth.js session
     /api/v1/* ────────► FastAPI           (OAuth / 残余 API)
              │         services/api
              │              │
              ▼              ▼
           Redis         PostgreSQL
     (cache/rl/auth)    (Prisma + SQLAlchemy 共表)
              │
┌─────────────┴──────────┐
│ Alert Worker (Node)    │──► 提醒 / 纸面限价撮合 / replay drain
└────────────────────────┘
```

**双栈过渡：** 业务 API 走 `/api/v1`；Next 仅白名单：Auth.js 壳（410）+ MCP Streamable HTTP。详见 [next-api-allowlist.md](./next-api-allowlist.md)。**波次 1–5 已完成。**

原则：

- 浏览器不直连券商 / Finnhub / Adanos / AI；密钥仅在服务端
- 行情：`MARKET_DATA_PROVIDERS` + 用户 `equityVendor` / `cryptoVendor`；**env Key 优先于 BYOK**（`resolve-market-creds.ts`）
- 请求内 `withUserMarket(userId)` 把用户 BYOK 注入 AsyncLocalStorage
- **扶摇（fuyao）在 router 中硬关闭**，不参与 failover
- 业务数据落 Postgres；行情短时缓存
- 真实下单 `@/lib/broker` 仍为 stub

## 2. 进程与部署单元

| 单元 | 入口 | 职责 |
|---|---|---|
| web | Next.js | UI + 白名单 API（Auth.js 410 壳、MCP）；`/api/v1` rewrite → api |
| api | `backend/` (FastAPI + uv) | REST：auth JWT / market / watchlist / trading / strategies(+lab) / ai / user / alerts / comments / research-cards / review / billing（含 Stripe）/ oauth / push / admin learn import |
| redis | Redis 7 | 行情短缓存、限流、refresh 吊销（无则进程内降级） |
| kafka | Apache Kafka（Compose `profile: full`） | 策略 replay/lab/mining 入队唤醒；`KAFKA_BROKERS` 空则关闭，Worker 仍扫表 |
| worker | `uv run python -m app.worker`（`backend/`） | 提醒邮件 + 模拟限价/止损撮合 + digest/push + sitemap；`/ws/quotes`；策略任务（Kafka 消费 + DB 扫表兜底） |
| db | PostgreSQL 16 | 持久化（Prisma 独占迁移） |

## 3. 目录结构（节选）

```text
src/
  app/[locale]/          # 页面：markets / analysis / symbol / watchlist / …
  app/api/               # BFF
  components/
    layout/              # AppShell、AppSidebar、TopbarIndexTicker、…
    market/              # 仪表盘、排行榜、热力、加密表、…
    symbol/              # 详情头、图表区、Tabs
    charts/              # CandleChart + 画线
    settings/            # BYOK / AI / 邀请等表单
  lib/
    market/              # session/UI helpers；live data via FastAPI
    api/                 # server-fetch → API_INTERNAL_URL
    trading/             # 模拟账户类型 / 客户端 hooks（撮合在 FastAPI）
    broker/              # 实盘扩展点（stub）
    ai/                  # 多厂商 AI（MCP 行情经 FastAPI）
    news.ts              # retired stub（资讯走 FastAPI）
    adanos/              # 情绪
    digest/              # 美股收盘自选摘要邮件
    crypto/secret-box.ts # BYOK 加解密
  workers/                  # retired stubs; real worker = backend/app/worker
  i18n/
messages/                # 10 份 locale JSON
prisma/
docs/
```

## 4. 前端信息架构

| 区域 | 行为 |
|---|---|
| `AppSidebar` | 市场 / 分析 / 自选 / 资产 / 提醒；底栏快捷入口；**收起仅图标**（持久化） |
| 顶栏 | 指数轮播、数据源角标、主题/语言/用户操作 |
| `/` | 市场 Tab（含 cn）、KPI、热力、排行（爱心）、IPO/情绪 |
| `/analysis` | 热门卡片进详情 |
| `/symbol/...` | 紧凑头 + K 线 + TradePanel + Tabs |
| `/watchlist` `/portfolio` `/alerts` `/settings` `/about` | 自选、模拟账户、提醒、设置、关于 |
| H5 | 底栏：市场 / 自选 / 提醒 / 资产 |

## 5. 鉴权流

1. `POST /api/auth/register`（可校验邀请码）→ bcrypt
2. Credentials 或 OAuth → JWT Session
3. 受保护写接口用 `auth()` 取 `user.id`
4. 设置变更后 `session.update` 同步偏好

## 6. 行情数据流

1. API Handler → `withUserMarket(session?.user?.id, …)`
2. `listProvidersFor(assetType)`：按 vendor 偏好排序可用源（已配置 = env 或 BYOK）
3. `withProviderFailover` 依次调用；失败换下一源
4. 响应可带 `source`；`/api/health` 暴露 provider 状态

凭证：

| 层 | 模块 |
|---|---|
| 解析 | `resolveLongbridgeCreds` 等（env ?? ALS） |
| 用户库 | `UserMarketCredential` + `encryptJson` / `decryptJson` |
| 注入 | `creds-context` AsyncLocalStorage |

资产类型：`stock` | `hk` | `cn` | `crypto`。

## 7. 模拟交易、提醒与任务队列

- 账户 / 持仓 / 订单 / FX：前端 `@/lib/trading/*` 展示；HTTP 走 `/api/v1/trading/*`
- 规则实验室：`@/lib/strategy/*`；回放结果落 `StrategyReplay`
- Worker：提醒发信、pending 限价/止损、digest/push、sitemap；策略任务优先消费 Kafka，否则扫表
- 策略任务：Postgres 状态机（`pending` → claim → `running` → `done`/`failed`）为真相；Kafka 只传 `job_id`；`KAFKA_BROKERS` 未设时纯扫表

## 8. 缓存与安全

- `cachedFetch`：内存 + `ApiCache` 表；键带源前缀
- BYOK 不明文回传前端；设置页只显示「已配置」
- `CREDENTIALS_ENCRYPTION_KEY` 必须保密（有 key + DB 密文即可解密）

## 9. 相关文档

- [要不要拆服务](./service-split-decision.md)
- [启动与环境](./getting-started.md)
- [行情多源与模拟交易](./market-trading-tech.md)
- [需求](./requirements.md)
- [API](./api.md) · [数据库](./database.md)
