# Tasks

## 1. Extract MCP HTTP host

- [x] 1.1 新增 `frontend/src/mcp/http-server.ts`（从 `app/api/mcp/route.ts` 抽出 CORS/Bearer/transport）；`MCP_HTTP_PORT` 可配；本地可启动并 401 无 token
- [x] 1.2 `package.json` 增加 `mcp:http`（或等价）；`mcp:smoke:http` 改用新基址 env（如 `MCP_HTTP_URL`）
- [x] 1.3 Compose（及 `.env.example`）增加 `mcp` 服务与端口；文档注明与 web 分离

## 2. Remove from Next

- [x] 2.1 删除 `frontend/src/app/api/mcp/route.ts`（或仅留 410+文档链接，优先删除）
- [x] 2.2 更新 `docs/next-api-allowlist.md`、`docs/architecture.md`、部署/Tunnel 说明：MCP = sidecar
- [x] 2.3 确认 stdio `npm run mcp` 仍可用；相关测试（auth/envelope/handlers）通过

## 3. Verify

- [x] 3.1 `cd frontend && npx tsc --noEmit`
- [x] 3.2 有 token 时对 sidecar 跑一次 `mcp:smoke:http`（或等价最小请求）；无 token 401
- [x] 3.3 对照 `mcp-hosting` spec 勾验收尾

## Workflow follow-up

- 完成后 archive + sync `mcp-hosting` 进主 specs。
- 后续可选：Python MCP、边缘统一路径。
