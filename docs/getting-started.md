# Q-Stock 启动与环境文档

本文说明本地开发、环境变量、数据库迁移、Worker 与 Docker 部署方式。

## 1. 环境要求

| 依赖 | 建议版本 |
|---|---|
| Node.js | 20+（推荐 22 / 24） |
| npm | 10+ |
| Python | 3.12+ + [uv](https://docs.astral.sh/uv/)（`backend/`） |
| Docker / Docker Compose | 可选；用于 Postgres 或全栈一键启动 |
| 操作系统 | Windows / macOS / Linux |

外部账号（按需）：

- [Longbridge OpenAPI](https://open.longbridge.com/) App Key / Secret / Access Token（推荐，美股行情）
- [Futu OpenAPI](https://open.futunn.com/zh-cn/api/overview/) Access Token 或 AppKey+私钥（云端 REST，无需 OpenD）
- [Finnhub](https://finnhub.io/) API Key（回退行情 + 新闻/财报/公告）
- [Adanos](https://adanos.org/) API Key（可选，情绪）
- [Resend](https://resend.com/) 或自有 SMTP（可选，提醒邮件）

## 2. 快速开始（本地开发）

### 2.1 克隆与安装

```bash
cd q-stock/frontend
npm install
cd ../backend
uv sync
```

前端不再 `prisma generate`（应用不依赖 `@prisma/client`）。库表迁移用 `npm run db:migrate` 或 Compose `migrate` 服务。`prepare` 会在仓库根安装 husky。

### 2.2 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env`，至少配置：

```env
APP_URL=http://localhost:3000
AUTH_SECRET=请替换为足够长的随机字符串
DATABASE_URL=postgresql://qstock:qstock@localhost:5432/qstock?schema=public
# 加密用户 BYOK（设置页保存长桥/富途等 Key 时需要）
CREDENTIALS_ENCRYPTION_KEY=请填入64位hex（node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"）
# 平台行情兜底（推荐至少配一个）
FINNHUB_API_KEY=
# 可选平台长桥 / 富途（有则全站优先用 env，无则走用户 BYOK）
# LONGBRIDGE_APP_KEY=
# LONGBRIDGE_APP_SECRET=
# LONGBRIDGE_ACCESS_TOKEN=
# FUTU_ACCESS_TOKEN=
```

可选：

```env
ADANOS_API_KEY=你的_adanos_key
EMAIL_FROM=alerts@example.com
RESEND_API_KEY=re_xxx
ALERT_POLL_INTERVAL_MS=45000
MARKET_DATA_PROVIDERS=longbridge,futu,finnhub,binance
```

**股票 failover**：（1）用户未配 Key/OAuth → 平台长桥 → 平台富途 → Finnhub；（2）用户仅富途 → 用户富途 → 平台长桥 → 平台富途 → Finnhub；（3）用户仅长桥 → 用户长桥 → 平台长桥 → 平台富途 → Finnhub。扶摇 / 币安 / OKX 仍 env 优先。富途设置页为 OAuth；长桥为填写 Key。设置页「已配置」只反映用户凭证。

### 2.3 启动数据库

仅启动 Postgres：

```bash
docker compose up -d db redis
# 可选：策略任务 Kafka（full）
# docker compose --profile full -f docker-compose.yml -f docker-compose.full.yml up -d
```

默认连接：

- Host: `localhost:5432`
- User / Password / DB: `qstock` / `qstock` / `qstock`

### 2.4 执行迁移

```bash
cd frontend
npm run db:migrate
```

开发期改 schema 可用：

```bash
npm run db:migrate:dev
```

### 2.5 启动 Web

```bash
cd frontend
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000)，默认英文（URL 无 `/en` 前缀，如 `/`、`/login`）；其它语言带前缀（如 `/zh-CN/...`）。共 10 种 locale，可在界面切换。

### 2.6 启动价格提醒 Worker

另开终端：

```bash
cd backend
uv run python -m app.worker
```

Worker 按 `ALERT_POLL_INTERVAL_MS`（默认 45000ms）轮询 `active` 提醒并尝试发信；在美股常规收盘后窗口（默认 16:00–17:00 ET）向有自选股的用户发送每日摘要邮件（行情、涨跌幅、情绪、AI 建议）。

### 2.7 投资知识文章（可选入库）

未跑 seed 时 `/learn` 仍读打包进代码的 TS 种子文。入库后 Web 优先读 `data/learn` 快照：

```bash
npm run db:migrate
# 种子：TS 文章 → 临时 JSON → Python CLI（写库 + 快照）
npm run learn:seed
# 或日更批次（须含 zh-CN + en）：
npm run learn:import -- data/batches/example-learn-batch.json
# 等价：cd backend && uv run python -m app.cli.learn_import path.json
```

HTTP 导入（需配置 `LEARN_IMPORT_SECRET`；API 须在跑）：

```bash
curl -X POST "$APP_URL/api/admin/learn/articles" \
  -H "Authorization: Bearer $LEARN_IMPORT_SECRET" \
  -H "Content-Type: application/json" \
  -d @data/batches/example-learn-batch.json
```

## 3. 环境变量说明

| 变量 | 必填 | 说明 |
|---|---|---|
| `APP_URL` | 建议 | 应用对外 URL，用于鉴权回调等 |
| `AUTH_SECRET` | 是 | Auth.js 密钥 |
| `AUTH_TRUST_HOST` | 建议 | Docker / 代理场景设为 `true` |
| `DATABASE_URL` | 是 | Prisma PostgreSQL 连接串 |
| `CREDENTIALS_ENCRYPTION_KEY` | 是* | 32 字节 hex/base64；加密用户 BYOK。缺则无法在设置页保存 Key |
| `MARKET_DATA_PROVIDERS` | 否 | 行情源优先级 CSV，默认含 longbridge,futu,finnhub,binance |
| `LONGBRIDGE_OAUTH_CLIENT_ID` | 否* | 用户设置页「去长桥验证」；注册 public client 后填入 |
| `LONGBRIDGE_OAUTH_REDIRECT_URI` | 否 | 默认 `{APP_URL}/api/oauth/longbridge/callback`（rewrite → FastAPI），须与注册时一致 |
| `LONGBRIDGE_APP_KEY` / `APP_SECRET` / `ACCESS_TOKEN` | 否 | 平台长桥兜底（旧版 API Key）；用户未 OAuth 时使用 |
| `FUTU_OAUTH_CLIENT_ID` | 否* | 用户设置页「去富途验证」；注册 public client 后填入 |
| `FUTU_OAUTH_REDIRECT_URI` | 否 | 默认 `{APP_URL}/api/oauth/futu/callback`（rewrite → FastAPI），须与注册时一致 |
| `FUTU_ACCESS_TOKEN` | 否 | 平台富途 Bearer（服务端兜底） |
| `FUTU_APP_KEY` + `FUTU_PRIVATE_KEY` | 否 | 平台富途 AppKey 签名（可选） |
| `FUYAO_API_KEY` | 否 | 平台扶摇；优先于用户 BYOK |
| `BINANCE_API_KEY` / `API_SECRET` | 否 | 可选；有 Key 时走官方 API Host |
| `OKX_API_KEY` / `API_SECRET` / `PASSPHRASE` | 否 | 可选 |
| `FINNHUB_API_KEY` | 否* | 平台 Finnhub；无长桥/富途时的股票行情与资讯兜底 |
| `ADANOS_API_KEY` | 否 | 缺失时情绪区降级 |
| `EMAIL_FROM` | 发信时 | 发件人地址 |
| `RESEND_API_KEY` | 否 | 优先邮件通道 |
| `SMTP_HOST` | 否 | Resend 未配置时的 SMTP 主机 |
| `SMTP_PORT` | 否 | 默认 `587` |
| `SMTP_USER` / `SMTP_PASS` | 否 | SMTP 认证 |
| `SMTP_SECURE` | 否 | `true` 启用 TLS |
| `ALERT_POLL_INTERVAL_MS` | 否 | Worker 轮询间隔，默认 45000 |
| `QUOTE_POLL_MS` | 否 | Quote WS 兜底轮询间隔，默认 4000（1G 主机勿低于 1500） |
| `CACHE_MEMORY_MAX` | 否 | 进程内 API 缓存条数上限，默认 250 |
| `LEARN_DATA_DIR` | 否 | 投资知识文章磁盘快照目录，默认 `data/learn` |
| `LEARN_IMPORT_SECRET` | 导入 API 时 | `POST /api/admin/learn/articles`（rewrite → `/api/v1/admin/learn/articles`）的 Bearer；未设则 401 |
| `KAFKA_BROKERS` | 否 | 逗号分隔 broker；空则策略任务仅扫表。full：`docker compose --profile full -f docker-compose.yml -f docker-compose.full.yml up -d` |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | 否 | Google Analytics 4 衡量 ID（`G-…`）；未设则不加载统计 |
| `GOOGLE_SITE_VERIFICATION` | 否 | Search Console HTML 标签验证码（`content` 值） |
| `SITEMAP_OUT_DIR` | 否 | 每日 sitemap XML 输出目录，默认 `public/sitemaps`（Python Worker `tick_seo_sitemap` 美东午夜窗口写入；Web `/sitemap.xml` 优先读此目录） |
| `SITEMAP_RANK_LIMIT` | 否 | 每市场 ranks/种子标的上限，默认 120 |
| `SITEMAP_MAX_URLS_PER_FILE` | 否 | Next 兜底生成时单个 sitemap XML 最多 `<url>` 条数，默认 500；超出则拆成 `sitemap-stock-1.xml`… |
| `WATCHLIST_DIGEST_ENABLED` | 否 | 美股收盘自选摘要，默认开启；设 `false` 关闭 |
| `WATCHLIST_DIGEST_START_ET` / `END_ET` | 否 | 发信窗口（ET），默认 `16:00`–`17:00` |
| `WATCHLIST_DIGEST_AI_MAX` | 否 | 每用户 AI 分析标的上限，默认 `8` |

说明：

- **行情凭证与 failover**：FastAPI `services/market/router.py` + BYOK（用户券商 Key 优先，平台 Key 兜底）。
- 未配置 `RESEND_API_KEY` 且无 `SMTP_HOST` 时，提醒触发只写日志，不真正发信。
- Compose 中 `web` / `worker` / `api` 的 `DATABASE_URL` 会覆盖为指向服务名 `db` 的内网地址。

## 4. 常用脚本

在 `frontend/`：

| 命令 | 作用 |
|---|---|
| `npm run dev` | 开发服务器（Turbopack） |
| `npm run build` | 生产构建（不含 prisma generate） |
| `npm run start` | 启动生产构建产物 |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Prisma 迁移 deploy（web 启动不再跑） |
| `npm run db:migrate:dev` | 开发迁移 |
| `npm run db:push` | 直接推送 schema（不生成迁移文件） |
| `npm run billing:grant-pro` | 发放 Pro（转发 `uv run python -m app.cli.grant_pro`） |
| `npm run billing:create-code` | 创建兑换码（`app.cli.create_redeem_code`） |
| `npm run learn:seed` / `learn:import` | Learn 种子/JSON 导入（`app.cli.learn_import`，无 Prisma） |

在 `backend/`：

| 命令 | 作用 |
|---|---|
| `uv run python run_dev.py` | FastAPI 开发（可设 `API_PORT`） |
| `uv run python -m app.worker` | 价格提醒 / 撮合 / 摘要 / sitemap Worker |
| `uv run python -m app.cli.grant_pro <email> [days]` | 发放 Pro |
| `uv run python -m app.cli.create_redeem_code [CODE] [days] [max]` | 创建兑换码 |
| `uv run python -m app.cli.learn_import <json>` | Learn JSON 导入 + 快照 |
| `uv run pytest` | 后端单测 |

## 5. Docker 一键启动

适用于希望同时拉起 Web、Postgres、Worker 的场景。

```bash
cp .env.example .env
# 填写 AUTH_SECRET、FINNHUB_API_KEY 等
docker compose up --build
```

| 服务 | 说明 |
|---|---|
| `db` | PostgreSQL 16，端口 5432 |
| `migrate` | 一次性 `prisma migrate deploy`（web 依赖其成功） |
| `web` | Next.js standalone，端口 3000；仅 `node server.js` |
| `mcp` | Streamable HTTP MCP sidecar，端口 3002 |
| `worker` | `python -m app.worker`（backend 镜像） |

访问：

- 前端：[http://localhost:3000](http://localhost:3000)
- 健康检查：[http://localhost:3000/api/health](http://localhost:3000/api/health)

停止：

```bash
docker compose down
```

保留数据卷仅停容器：

```bash
docker compose stop
```

清除数据（慎用）：

```bash
docker compose down -v
```

## 6. 推荐本地拓扑

```text
浏览器 / H5
    │
    ▼
Next.js (npm run dev) ──► Finnhub / Adanos
    │
    ├── PostgreSQL (docker compose up -d db)
    │
Worker (npm run worker) ──► Finnhub quote + Email
```

开发时建议：

1. Compose 只起 `db`
2. 本机跑 `npm run dev` + `npm run worker`
3. 便于热更新与调试

## 7. 常见问题

### 7.1 Node 版本过低

Next.js 15 需要 Node 18.18+ / 20+。若 `nvm` 可用：

```bash
nvm install 22
nvm use 22
```

### 7.2 Prisma / 数据库连不上

- 确认 `docker compose up -d db` 已就绪
- 检查 `.env` 中 `DATABASE_URL` 端口与账号
- Compose 全栈启动时，容器内应使用主机名 `db`，不是 `localhost`

### 7.3 行情接口报错 / 空数据

- 检查 `FINNHUB_API_KEY`
- 免费档可能触发 429，稍后重试或减少刷新频率

### 7.4 情绪区一直不可用

- 检查 `ADANOS_API_KEY` 与套餐额度
- 属预期降级行为，不影响主行情

### 7.5 提醒不发邮件

- 配置 `RESEND_API_KEY` + `EMAIL_FROM`，或完整 SMTP
- 确认 Worker 进程在跑
- 未配置邮件时查看 Worker 控制台日志

### 7.6 Windows PowerShell 注意

部分环境不支持 `&&`，可分步执行：

```powershell
cp .env.example .env
npm install
npm run db:migrate
npm run dev
```

## 8. 健康检查

```bash
curl http://localhost:3000/api/health
```

期望大致返回：

```json
{
  "ok": true,
  "finnhub": true,
  "adanos": true
}
```

`ok: false` 通常表示数据库不可用。

## 9. 相关文档

- [需求文档](./requirements.md)
- [开发指南](./development.md)
- [排障手册](./troubleshooting.md)
- [生产部署](./deployment.md)
- 根目录 [README.md](../README.md)
- 环境变量模板：[.env.example](../.env.example)
