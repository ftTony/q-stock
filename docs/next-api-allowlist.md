# Next `/api` allowlist（波次 5 + mcp-off-next）

业务 HTTP 以 FastAPI `/api/v1` 为真相。Next `src/app/api` **仅允许**下列路径；新增业务路由须进 FastAPI，不得再扩白名单（除非新开 OpenSpec 变更）。

| 路径 | 状态 | 原因 |
|---|---|---|
| `/api/auth/[...nextauth]` | **保留** | Auth.js 壳已退役，handlers 返回 **410**；占位避免旧客户端/书签 404。正式鉴权：`/api/v1/auth/*`。 |

**MCP Streamable HTTP** 不在 Next：独立 sidecar（`npm run mcp:http` / Compose 服务 `mcp`，默认 `:3002`）。Token 签发/吊销：FastAPI `/api/v1/user/mcp-tokens`。Tool 取数仍经 FastAPI（Bearer `qsk_mcp_*`）。本地 stdio：`npm run mcp`。

已迁离 Next（经 rewrite → `/api/v1`）的边缘能力：

- `POST /api/admin/learn/articles` → `/api/v1/admin/learn/articles`（`LEARN_IMPORT_SECRET` Bearer）
- 行情 / 榜单 / 资讯 / 交易等业务 HTTP → `/api/v1/*`（Node `lib/market/providers` 已删除）
- 原 `/api/mcp` → MCP sidecar（见 `docs/architecture.md` / Compose `mcp`）

核对：

```bash
# 应仅剩 allowlist 下的 route.ts
find frontend/src/app/api -name 'route.ts'
```

期望：

- `frontend/src/app/api/auth/[...nextauth]/route.ts`
