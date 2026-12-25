/** Canonical hosted MCP URL for marketing / host configs (never window.origin). */
/** Tunnel path `/mcp` → Compose sidecar :3002 (not Next `/api/mcp`). */
export const MCP_PUBLIC_URL = "https://www.q-stock.cn/mcp";

/** Server-side helper when APP_URL is a real public origin. */
export function mcpPublicUrl(): string {
  return MCP_PUBLIC_URL;
}
