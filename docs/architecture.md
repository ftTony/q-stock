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
     Next rewrite      Next 白名单 API     FastAPI JWT
     /api/v1/* ────────► FastAPI           (/api/v1/auth/*)
              │         services/api        Auth.js 壳 → 410
              │              │
              ▼              ▼
           Redis         PostgreSQL
     (cache/rl/auth)    (Prisma 迁移 + SQLAlchemy 共表)
              │
┌─────────────┴──────────┐
│ Worker (Python)        │──► 提醒 / 纸面限价撮合 / digest·push
│ `python -m app.worker` │    sitemap / 策略任务 / quote WS
└────────────────────────┘
┌────────────────────────┐
│ MCP HTTP (Node sidecar)│──► Streamable HTTP；tools → FastAPI
│ :3002 / npm run mcp:http│   Bearer qsk_mcp_*
└────────────────────────┘
```

**API 边界：** 业务走 `/api/v1`（rewrite → FastAPI）；Next 仅白名单 Auth.js 壳（410）。MCP Streamable HTTP 为独立 sidecar，不进 Next。详见 [next-api-allowlist.md](./next-api-allowlist.md)。

原则：

- 浏览器不直连券商 / Finnhub / Adanos / AI；密钥仅在服务端
- 行情：`MARKET_DATA_PROVIDERS` + 用户 `equityVendor` / `cryptoVendor`；凭证解析与 failover 在 FastAPI `services/market`（平台 env Key 与 BYOK）
- 请求内用户 BYOK 经 FastAPI deps / store 注入，不经 Node providers
- 扶摇（fuyao）按配置启用（`is_provider_enabled` + API Key），参与 CN 等路由
- 业务数据落 Postgres；行情短时缓存优先 Redis（api）/ 有界内存（web SEO 等）
- 真实下单 `@/lib/broker` 仍为 stub

## 2. 进程与部署单元

| 单元 | 入口 | 职责 |
|---|---|---|
| web | Next.js | UI + Auth.js 410 壳；`/api/v1` rewrite → api（不跑 migrate） |
| migrate | Compose one-shot / `npm run db:migrate` | Prisma `migrate deploy`（schema 在 `frontend/prisma`） |
| mcp | `npm run mcp:http` / Compose `mcp` | Streamable HTTP MCP（TS tools → FastAPI）；默认 `:3002` |
| api | `backend/` (FastAPI + uv) | REST：auth JWT / market / watchlist / trading / strategies(+lab) / ai / user / alerts / comments / research-cards / review / billing（含 Stripe）/ oauth / push / admin learn import |
| redis | Redis 7 | 行情短缓存、限流、refresh 吊销（无则进程内降级） |
| kafka | Apache Kafka（Compose `profile: full`） | 策略 replay/lab/mining 入队唤醒；`KAFKA_BROKERS` 空则关闭，Worker 仍扫表 |
| worker | `uv run python -m app.worker`（`backend/`） | 提醒邮件 + 模拟限价/止损撮合 + digest/push + sitemap；`/ws/quotes`；策略任务（Kafka 消费 + DB 扫表兜底） |
| db | PostgreSQL 16 | 持久化（Prisma 独占迁移） |

## 3. 目录结构（节选）

```text
frontend/
  src/app/[locale]/     # 页面：markets / analysis / symbol / watchlist / …
  src/app/api/          # 白名单：auth 410
  src/mcp/              # stdio + http-server sidecar（非 Next route）
  src/components/       # layout / market / symbol / charts / settings / …
  src/lib/
    market/             # session/UI helpers；live data via FastAPI
    api/                # server-fetch → API_INTERNAL_URL
    trading/            # 模拟账户类型 / 客户端数学（撮合在 FastAPI）
    broker/             # 实盘扩展点（stub）
    cache.ts            # 有界内存 cachedFetch（请求路径无 Prisma）
  workers/              # retired stubs
  prisma/               # 迁移仍由 Prisma 拥有
backend/
  app/api/v1/           # FastAPI 路由
  app/services/market/  # 行情 router / providers（Python）
  app/worker/           # 提醒 / 撮合 / digest / push / sitemap / quote-ws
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

1. `POST /api/v1/auth/register`（可校验邀请码）→ bcrypt
2. 邮箱密码或 OAuth → FastAPI JWT（access / refresh）
3. 受保护写接口用 Bearer JWT；Next `auth()` shim 读同一会话约定
4. 偏好经 `/api/v1/user/*` 更新

## 6. 行情数据流

1. Browser / SSR → FastAPI `/api/v1/market/*`（SSR 经 `API_INTERNAL_URL` + `serverApiFetchJson`）
2. FastAPI `services/market/router`：按资产类型与 vendor 偏好排序可用源
3. failover 依次调用；失败换下一源；响应可带 `source`
4. `/api/v1/health`（及 web 健康检查）暴露服务状态

凭证：平台 env Key 与用户 `UserMarketCredential`（加密入库）在 FastAPI 侧解析；CN 可走扶摇（配置启用时）。

资产类型：`stock` | `hk` | `cn` | `crypto`。

## 7. 模拟交易、提醒与任务队列

- 账户 / 持仓 / 订单 / FX：前端 `@/lib/trading/*` 展示；HTTP 走 `/api/v1/trading/*`
- 规则实验室：编辑在浏览器 `@/lib/strategy/*`；执行与任务在 Python worker / FastAPI
- Worker：提醒发信、pending 限价/止损、digest/push、equity 榜预写 Redis、sitemap（DB+ranks+seeds）；quote-ws 接富途云 Quote WS 真推（失败则 REST 轮询兜底）；策略任务优先消费 Kafka，否则扫表
- 策略任务：Postgres 状态机（`pending` → claim → `running` → `done`/`failed`）为真相；Kafka 只传 `job_id`；`KAFKA_BROKERS` 未设时纯扫表

## 8. 缓存与安全

- Web `cachedFetch`：有界进程内内存（`CACHE_MEMORY_MAX`）；**不**写 Prisma `ApiCache`
- API / Worker：行情短缓存走 Redis（无则进程内降级）；equity 热点/涨跌榜由 Worker 预写成品键，请求优先读（可 stale）；K 线同键 singleflight + 粗窗口键
- BYOK 不明文回传前端；设置页只显示「已配置」
- `CREDENTIALS_ENCRYPTION_KEY` 必须保密（有 key + DB 密文即可解密）

## 9. 相关文档

- [要不要拆服务](./service-split-decision.md)
- [启动与环境](./getting-started.md)
- [行情多源与模拟交易](./market-trading-tech.md)
- [需求](./requirements.md)
- [API](./api.md) · [数据库](./database.md)
