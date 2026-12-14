import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

const TOKEN_PREFIX = "qsk_mcp_";
const MAX_ACTIVE_TOKENS = 10;
const LABEL_MAX = 64;

export function hashMcpToken(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

export function generateMcpTokenPlaintext(): string {
  return `${TOKEN_PREFIX}${randomBytes(24).toString("base64url")}`;
}

export function mcpTokenPrefix(plaintext: string): string {
  return plaintext.slice(0, Math.min(16, plaintext.length));
}

export type McpTokenListItem = {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

export async function listMcpTokens(userId: string): Promise<McpTokenListItem[]> {
  const rows = await prisma.userMcpToken.findMany({
    where: { userId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    take: MAX_ACTIVE_TOKENS,
    select: {
      id: true,
      label: true,
      prefix: true,
      createdAt: true,
      lastUsedAt: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    prefix: r.prefix,
    createdAt: r.createdAt.toISOString(),
    lastUsedAt: r.lastUsedAt?.toISOString() ?? null,
  }));
}

export async function createMcpToken(opts: {
  userId: string;
  label?: string;
}): Promise<{ id: string; token: string; prefix: string; label: string }> {
  const active = await prisma.userMcpToken.count({
    where: { userId: opts.userId, revokedAt: null },
  });
  if (active >= MAX_ACTIVE_TOKENS) {
    throw new Error(
      `Too many MCP tokens (max ${MAX_ACTIVE_TOKENS}). Revoke one first.`,
    );
  }

  const label = String(opts.label ?? "")
    .trim()
    .slice(0, LABEL_MAX);
  const token = generateMcpTokenPlaintext();
  const tokenHash = hashMcpToken(token);
  const prefix = mcpTokenPrefix(token);

  const row = await prisma.userMcpToken.create({
    data: {
      userId: opts.userId,
      label,
      tokenHash,
      prefix,
    },
    select: { id: true, label: true, prefix: true },
  });

  return { id: row.id, token, prefix: row.prefix, label: row.label };
}

export async function revokeMcpToken(opts: {
  userId: string;
  tokenId: string;
}): Promise<boolean> {
  const result = await prisma.userMcpToken.updateMany({
    where: {
      id: opts.tokenId,
      userId: opts.userId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
  return result.count > 0;
}

/**
 * Verify Bearer plaintext; returns userId or null.
 * Throttles lastUsedAt writes (~1/min) to spare the small DB host.
 */
export async function verifyMcpBearerToken(
  plaintext: string,
): Promise<{ userId: string; tokenId: string } | null> {
  const raw = plaintext.trim();
  if (!raw.startsWith(TOKEN_PREFIX) || raw.length < 20) return null;

  const tokenHash = hashMcpToken(raw);
  const row = await prisma.userMcpToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true, lastUsedAt: true },
  });
  if (!row || row.revokedAt) return null;

  const now = Date.now();
  const last = row.lastUsedAt?.getTime() ?? 0;
  if (now - last > 60_000) {
    void prisma.userMcpToken
      .update({
        where: { id: row.id },
        data: { lastUsedAt: new Date(now) },
      })
      .catch(() => undefined);
  }

  return { userId: row.userId, tokenId: row.id };
}

export function parseBearerAuthorization(
  header: string | null,
): string | null {
  if (!header) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return m?.[1] ?? null;
}
