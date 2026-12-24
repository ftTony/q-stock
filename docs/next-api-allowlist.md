# Next `/api` allowlist（波次 5）

业务 HTTP 以 FastAPI `/api/v1` 为真相。Next `src/app/api` **仅允许**下列路径；新增业务路由须进 FastAPI，不得再扩白名单（除非新开 OpenSpec 变更）。

| 路径 | 状态 | 原因 |
|---|---|---|
| `/api/auth/[...nextauth]` | **保留** | Auth.js 壳已退役，handlers 返回 **410**；占位避免旧客户端/书签 404。正式鉴权：`/api/v1/auth/*`。本变更**不删除**该路由。 |
| `/api/mcp` | **保留（Next）** | Streamable HTTP MCP（`@modelcontextprotocol/sdk` + TS tools）。Token 签发/吊销已在 FastAPI `/api/v1/user/mcp-tokens`；传输层仍挂 Next，避免整包迁 SDK。后续可单独变更迁 Python。 |

已迁离 Next（经 rewrite → `/api/v1`）的边缘能力：

- `POST /api/admin/learn/articles` → `/api/v1/admin/learn/articles`（`LEARN_IMPORT_SECRET` Bearer）

核对：

```bash
# 应仅剩 allowlist 下的 route.ts
find frontend/src/app/api -name 'route.ts'
```

期望：

- `frontend/src/app/api/auth/[...nextauth]/route.ts`
- `frontend/src/app/api/mcp/route.ts`
