import { AsyncLocalStorage } from "node:async_hooks";

type McpAuthStore = { userId: string };

const mcpAuthAls = new AsyncLocalStorage<McpAuthStore>();

/** Run MCP tool handlers with a request-scoped user id (hosted HTTP). */
export function runWithMcpUserId<T>(userId: string, fn: () => T): T {
  return mcpAuthAls.run({ userId }, fn);
}

export async function runWithMcpUserIdAsync<T>(
  userId: string,
  fn: () => Promise<T>,
): Promise<T> {
  return mcpAuthAls.run({ userId }, fn);
}

/**
 * Resolve acting user: HTTP ALS first, then stdio env `QSTOCK_MCP_USER_ID`.
 */
export function requireMcpUserId(): string {
  const fromAls = mcpAuthAls.getStore()?.userId?.trim();
  if (fromAls) return fromAls;

  const id = String(process.env.QSTOCK_MCP_USER_ID ?? "").trim();
  if (!id) {
    throw new Error(
      "MCP user is not authenticated. Use a Bearer token on the hosted endpoint, or set QSTOCK_MCP_USER_ID for local stdio.",
    );
  }
  return id;
}
