# Design

## Context

一期已有 `src/mcp/`：stdio + 5 个只读 tool；鉴权靠进程环境 `QSTOCK_MCP_USER_ID`。SDK 已含 `WebStandardStreamableHTTPServerTransport`，可挂到 Next.js Route Handler。生产站 1GB / 1 vCPU，请求路径必须无状态、有界限流。见 `proposal.md` Why。

## Goals / Non-Goals

**Goals:**

- 官网 URL + Settings 令牌即可连 Cursor / 豆包 / WorkBuddy
- 复用现有 tool handlers；HTTP 与 stdio 共用同一 `createQStockMcpServer` 工厂
- 令牌哈希入库；小机友好的无状态 Streamable HTTP

**Non-Goals:**

- OAuth 2.1 授权码 / 动态客户端注册
- 改 tool 语义或新增行情类 tool
- 去掉 stdio（保留给自托管）

## Decisions

### 1. Transport：Streamable HTTP（无状态 JSON）挂 `/api/mcp`

- **选**：`WebStandardStreamableHTTPServerTransport` + 每请求新建 transport/server（或等价无状态 handler），适配 Next.js App Router。
- **不选**：长期 SSE session 表（小机内存/连接成本高）；单独微服务（部署复杂）。
- Cursor / 豆包插件 / WorkBuddy 远程均以 HTTPS URL 为主。

### 2. 鉴权：Settings 签发 `qsk_mcp_…` Bearer

- 表 `UserMcpToken`：`userId`, `label`, `tokenHash` (sha256), `prefix`, `createdAt`, `lastUsedAt?`, `revokedAt?`
- 创建时返回明文一次；列表只回 prefix + 元数据
- `/api/mcp`：校验 `Authorization: Bearer` → 查哈希 → `AsyncLocalStorage` / request-scoped `setMcpUserId(userId)` 供 `requireMcpUserId()` 读取
- stdio 路径仍可读 `QSTOCK_MCP_USER_ID`（开发/自托管）

### 3. API 面

| 路径 | 用途 |
|---|---|
| `POST/GET/DELETE /api/mcp` | MCP Streamable HTTP（按 SDK 需要导出的方法） |
| `GET/POST /api/user/mcp-tokens` | 列表 / 创建 |
| `DELETE /api/user/mcp-tokens/[id]` | 撤销 |

会话 cookie **不**用于 MCP 宿主（宿主无浏览器 cookie）；仅 Settings CRUD 用现有登录会话。

### 4. 营销页

- 主路径：登录 → 设置生成令牌 → 复制 `https://www.q-stock.cn/api/mcp` + Bearer 配置
- 「自托管 / 本机 stdio」折叠，不再红线三项（克隆 / cuid / 本机 Node）当主路径

### 5. 小机

- 每用户限流（沿用/扩展 `createRateLimiter`，key = userId）
- tool 已有 `take` 上限；HTTP 层短超时失败软降
- 不在 MCP 路由 `force-dynamic` 之外做全表扫描

### 6. 文件拆分

- `src/mcp/server.ts` 保持工厂；HTTP 入口 `src/app/api/mcp/route.ts` 薄
- 令牌：`src/lib/mcp/token.ts` + API routes；设置 UI 独立小组件 `<500` 行

## Risks / Trade-offs

- [部分宿主仍偏好 stdio] → `/mcp` 保留高级折叠；主推 HTTPS
- [令牌泄露] → 可撤销；哈希存储；文案强调勿提交仓库
- [Serverless/多实例 lastUsedAt 写放大] → lastUsedAt 可节流更新或省略首版
- [SDK 与 Next body 流兼容] → 优先官方 web-standard 示例；必要时固定 `nodejs` runtime

## Migration Plan

1. Prisma migrate 加表 → 部署 API → Settings UI → 改 `/mcp` 文案
2. 回滚：下线路由 + 隐藏 UI；表可留空
3. 已有 stdio 用户无破坏性变更

## Open Questions

- （无阻塞）是否仅 Pro 可用：本变更默认登录即可，配额靠限流；若要收费闸另开变更
