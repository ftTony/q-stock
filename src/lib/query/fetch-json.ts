import { acquireRequestBudget } from "@/lib/network/request-budget";

/** Shared JSON fetch for React Query hooks. */
export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  return acquireRequestBudget(async () => {
    const externalSignal = init?.signal;
    const timeout = AbortSignal.timeout(12_000);
    const signal = externalSignal
      ? AbortSignal.any([externalSignal, timeout])
      : timeout;
    const res = await fetch(url, { ...init, signal });
    const data = (await res.json().catch(() => ({}))) as T & {
      error?: string;
      code?: string;
    };
    if (!res.ok) {
      const err = new Error(
        typeof data.error === "string"
          ? data.error
          : `Request failed (${res.status})`,
      ) as Error & {
        code?: string;
        status?: number;
        retryAfterMs?: number;
      };
      if (typeof data.code === "string" && data.code) err.code = data.code;
      err.status = res.status;
      const retryAfter = res.headers.get("Retry-After");
      if (retryAfter) {
        const seconds = Number(retryAfter);
        err.retryAfterMs = Number.isFinite(seconds)
          ? seconds * 1000
          : 0;
      }
      throw err;
    }
    return data;
  }, init?.signal ?? undefined);
}
