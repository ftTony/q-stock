import { apiFetchJson, type ApiFetchInit } from "@/lib/api/client";
import { acquireRequestBudget } from "@/lib/network/request-budget";

export type FetchJsonInit = ApiFetchInit & {
  /** Client abort budget; default 12s. Candles use a longer window. */
  timeoutMs?: number;
};

/** Shared JSON fetch for React Query hooks (FastAPI main path + request budget). */
export async function fetchJson<T>(
  url: string,
  init?: FetchJsonInit,
): Promise<T> {
  const timeoutMs = init?.timeoutMs ?? 12_000;
  const { timeoutMs: _timeoutMs, ...fetchInit } = init ?? {};
  return acquireRequestBudget(async () => {
    const externalSignal = fetchInit.signal;
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = externalSignal
      ? AbortSignal.any([externalSignal, timeout])
      : timeout;
    return apiFetchJson<T>(url, { ...fetchInit, signal });
  }, init?.signal ?? undefined);
}
