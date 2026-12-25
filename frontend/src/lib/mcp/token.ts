/**
 * MCP Bearer helpers. Token CRUD lives on FastAPI `/api/v1/user/mcp-tokens`.
 * Hosted MCP verifies via FastAPI `/api/v1/auth/me` (accepts `qsk_mcp_*`).
 */
import { createHash, randomBytes } from "node:crypto";
import { serverApiFetchJson } from "@/lib/api/server-fetch";

const TOKEN_PREFIX = "qsk_mcp_";

export function hashMcpToken(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

export function generateMcpTokenPlaintext(): string {
  return `${TOKEN_PREFIX}${randomBytes(24).toString("base64url")}`;
}

export function mcpTokenPrefix(plaintext: string): string {
  return plaintext.slice(0, Math.min(16, plaintext.length));
}

export function parseBearerAuthorization(
  header: string | null,
): string | null {
  if (!header) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return m?.[1] ?? null;
}

/**
 * Verify MCP Bearer via FastAPI (same token FastAPI deps accept).
 */
export async function verifyMcpBearerToken(
  plaintext: string,
): Promise<{ userId: string; tokenId: string } | null> {
  const raw = plaintext.trim();
  if (!raw.startsWith(TOKEN_PREFIX) || raw.length < 20) return null;

  try {
    const data = await serverApiFetchJson<{
      user?: { id?: string };
    }>("/api/v1/auth/me", {
      headers: { Authorization: `Bearer ${raw}` },
      timeoutMs: 4_000,
    });
    const userId = data.user?.id?.trim();
    if (!userId) return null;
    // tokenId not exposed by /me; MCP ALS only needs userId.
    return { userId, tokenId: "fastapi" };
  } catch {
    return null;
  }
}
