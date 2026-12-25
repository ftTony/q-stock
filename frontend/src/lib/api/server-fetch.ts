/**
 * Server-only fetch against FastAPI (`API_INTERNAL_URL`).
 * Public ranks/quotes do not need cookies; pass `auth: true` for user routes
 * (forwards MCP Bearer from ALS when present).
 */

const DEFAULT_BASE = "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = 6_000;

export function apiInternalBase(): string {
  const raw = process.env.API_INTERNAL_URL?.trim();
  if (!raw) return DEFAULT_BASE;
  return raw.replace(/\/+$/, "");
}

function joinUrl(base: string, path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

export type ServerApiFetchOptions = RequestInit & {
  /** Attach MCP / session Bearer when available. */
  auth?: boolean;
  timeoutMs?: number;
};

export async function serverApiFetchJson<T>(
  path: string,
  init?: ServerApiFetchOptions,
): Promise<T> {
  const timeoutMs = init?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const parent = init?.signal;
  if (parent) {
    if (parent.aborted) ctrl.abort();
    else parent.addEventListener("abort", () => ctrl.abort(), { once: true });
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.auth) {
    try {
      const { getMcpBearerToken } = await import("@/mcp/auth");
      const bearer = getMcpBearerToken();
      if (bearer) headers.Authorization = `Bearer ${bearer}`;
    } catch {
      /* stdio / non-MCP */
    }
  }

  const { auth: _auth, timeoutMs: _t, ...rest } = init ?? {};
  void _auth;
  void _t;

  try {
    const res = await fetch(joinUrl(apiInternalBase(), path), {
      ...rest,
      signal: ctrl.signal,
      cache: "no-store",
      headers,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `FastAPI ${path} HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`,
      );
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
