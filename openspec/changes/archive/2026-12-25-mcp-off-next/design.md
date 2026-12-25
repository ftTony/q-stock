# Design

## Context

See `proposal.md` — Why。现状：`frontend/src/app/api/mcp/route.ts` 内嵌 MCP SDK；`createQStockMcpServer` + `handlers` 已全部经 `serverApiFetchJson` → FastAPI；token CRUD/校验在 FastAPI。`npm run mcp` 为 stdio。

## Goals / Non-Goals

**Goals:**

- Web 进程不再加载 MCP SDK / 处理 Streamable HTTP。
- 对外能力与鉴权语义不变（Bearer `qsk_mcp_*`）。
- Compose 可启动 MCP HTTP；文档与 smoke 更新。

**Non-Goals:**

- Python 重写 tools / MCP SDK。
- 改变工具清单或 envelope 格式。
- 去掉 NextAuth 410 壳。

## Decisions

### 1. Node sidecar（复用 TS），不先上 Python MCP

- **选择**：独立入口（如 `tsx src/mcp/http-server.ts` 或 `node` 包装），监听 `MCP_HTTP_PORT`（默认 3002），逻辑从现 `route.ts` 抽出。
- **理由**：工具与 SDK 已稳定；Python 移植成本高且非本刀必需。
- **备选**：FastAPI + mcp Python SDK — 列为后续变更。

### 2. 公网入口

- **优先**：Cloudflare Tunnel / 反代将 `https://域名/mcp` 或 `/api/mcp` 指到 sidecar（与 quote-ws 类似）。
- **开发**：`API`/`web` 旁 `mcp` 服务；可选 Next rewrite 仅转发（无 SDK）——若 rewrite 仍会占用 web，生产仍应直连 sidecar。
- **本变更默认**：Compose 增加 `mcp`；文档写清 URL；删除 Next SDK 路由。若需兼容旧路径，用边缘反代而非 Next。

### 3. 代码结构

- `src/mcp/http-server.ts`：HTTP + CORS + Bearer + ALS（从 route 抽出）。
- `route.ts`：删除；或 410 Gone 指向新文档 URL（二选一，设计倾向 **删除** + 文档）。
- `verifyMcpBearerToken` 继续打 FastAPI `/auth/me`（或日后直连校验）。

### 4. 小机

- Sidecar：限制并发/超时；与 web 分进程避免 MCP 拖垮 SSR。
- 不默认与 web 同进程 `tsx` 多开无上限。

## Risks / Trade-offs

- [多一 Node 常驻] → 可接受；内存用 env 限制；文档标明可关掉 MCP。
- [旧客户端仍打 web `/api/mcp`] → 边缘反代或发布说明；可选短期 410+Link。
- [Smoke 基址变化] → 更新 `mcp:smoke:http` 环境变量。

## Migration Plan

1. 落地 http-server + Compose `mcp`。
2. 切 Tunnel/本地代理；跑 smoke。
3. 删 Next MCP route；更新 allowlist。
4. 回滚：恢复 route.ts（git）。

## Open Questions

- 无（公网路径默认文档化为 `/mcp` → sidecar；若坚持同源 `/api/mcp`，用边缘 rewrite，不写回 Next SDK）。
