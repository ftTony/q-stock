/** Per-user sliding-window limiter; bounded map for the 1GB host. */
export function createRateLimiter(opts?: {
  limit?: number;
  windowMs?: number;
  maxKeys?: number;
}) {
  const fromEnv = Number.parseInt(
    process.env.QSTOCK_MCP_RATE_LIMIT || "30",
    10,
  );
  const limit = Math.max(
    1,
    opts?.limit ?? (Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 30),
  );
  const windowMs = opts?.windowMs ?? 60_000;
  const maxKeys = Math.max(16, opts?.maxKeys ?? 500);
  const buckets = new Map<string, number[]>();

  function pruneKey(key: string, now: number) {
    const hits = buckets.get(key);
    if (!hits) return;
    while (hits.length && hits[0]! <= now - windowMs) hits.shift();
    if (!hits.length) buckets.delete(key);
  }

  function evictIfNeeded() {
    while (buckets.size >= maxKeys) {
      const oldest = buckets.keys().next().value;
      if (oldest === undefined) break;
      buckets.delete(oldest);
    }
  }

  return {
    limit,
    windowMs,
    check(userKey = "_anon") {
      const now = Date.now();
      pruneKey(userKey, now);
      let hits = buckets.get(userKey);
      if (!hits) {
        evictIfNeeded();
        hits = [];
        buckets.set(userKey, hits);
      }
      if (hits.length >= limit) {
        throw new Error(
          `MCP rate limit exceeded (${limit} calls / ${Math.round(windowMs / 1000)}s). Retry shortly.`,
        );
      }
      hits.push(now);
    },
  };
}
