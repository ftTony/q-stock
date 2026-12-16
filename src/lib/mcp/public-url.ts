/** Canonical hosted MCP URL for marketing / host configs (never window.origin). */
export const MCP_PUBLIC_URL = "https://www.q-stock.cn/api/mcp";

/** Server-side helper when APP_URL is a real public origin. */
export function mcpPublicUrl(): string {
  return MCP_PUBLIC_URL;
}
