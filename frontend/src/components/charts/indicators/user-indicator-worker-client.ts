/**
 * Client facade for user-indicator Worker (validate + unbounded calc).
 * Sync fallback when Worker unavailable; chart path uses cache + soft budget.
 */
"use client";

import {
  compileUserIndicatorSource,
  fingerprintUserBars,
  USER_INDICATOR_CACHE_READY_EVENT,
  validateUserIndicatorSource,
  type UserBar,
} from "@/components/charts/indicators/chart-user-indicator-runtime";
import type {
  UserIndicatorRequest,
  UserIndicatorResponse,
} from "@/components/charts/indicators/user-indicator-protocol";

const DEFAULT_TIMEOUT_MS = 4000;

type Pending = {
  resolve: (value: UserIndicatorResponse) => void;
  timer: ReturnType<typeof setTimeout>;
};

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

/** engineName → fingerprint → rows */
const calcCache = new Map<
  string,
  { key: string; rows: Array<Record<string, number | null | undefined>> }
>();

const inflight = new Set<string>();

function discardWorker() {
  if (!worker) return;
  worker.onmessage = null;
  worker.onerror = null;
  worker.terminate();
  worker = null;
}

function settleAllError(reason: string) {
  for (const [id, entry] of pending) {
    clearTimeout(entry.timer);
    entry.resolve({
      id,
      kind: "calc",
      ok: false,
      error: reason,
    });
  }
  pending.clear();
}

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  try {
    const instance = new Worker(
      new URL("./user-indicator.worker.ts", import.meta.url),
      { type: "module" },
    );
    instance.onmessage = (event: MessageEvent<UserIndicatorResponse>) => {
      const data = event.data;
      const entry = pending.get(data.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(data.id);
      entry.resolve(data);
    };
    instance.onerror = () => {
      discardWorker();
      settleAllError("worker-error");
    };
    worker = instance;
    return instance;
  } catch {
    return null;
  }
}

/** Omit on a union does not distribute — spell the body union explicitly. */
type UserIndicatorRequestBody =
  | Omit<Extract<UserIndicatorRequest, { kind: "calc" }>, "id">
  | Omit<Extract<UserIndicatorRequest, { kind: "validate" }>, "id">;

function post(
  msg: UserIndicatorRequestBody,
  timeoutMs: number,
): Promise<UserIndicatorResponse> {
  const w = getWorker();
  if (!w) {
    return Promise.resolve({
      id: 0,
      kind: msg.kind,
      ok: false,
      error: "no-worker",
    });
  }
  return new Promise((resolve) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      resolve({
        id,
        kind: msg.kind,
        ok: false,
        error: "timeout",
      });
    }, timeoutMs);
    pending.set(id, { resolve, timer });
    try {
      w.postMessage({ ...msg, id } as UserIndicatorRequest);
    } catch {
      clearTimeout(timer);
      pending.delete(id);
      resolve({ id, kind: msg.kind, ok: false, error: "post-failed" });
    }
  });
}

export function getCachedUserIndicatorCalc(
  engineName: string,
  bars: UserBar[],
): Array<Record<string, number | null | undefined>> | null {
  const hit = calcCache.get(engineName);
  if (!hit) return null;
  if (hit.key !== fingerprintUserBars(bars)) return null;
  return hit.rows;
}

/** Store rows from a paid main-thread calc (e.g. soft-budget overrun). */
export function putCachedUserIndicatorCalc(
  engineName: string,
  bars: UserBar[],
  rows: Array<Record<string, number | null | undefined>>,
  notify = true,
) {
  storeCache(engineName, bars, rows, notify);
}

function storeCache(
  engineName: string,
  bars: UserBar[],
  rows: Array<Record<string, number | null | undefined>>,
  notify = true,
) {
  calcCache.set(engineName, {
    key: fingerprintUserBars(bars),
    rows,
  });
  if (notify && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(USER_INDICATOR_CACHE_READY_EVENT, {
        detail: { engineName },
      }),
    );
  }
}

/**
 * Prefetch / refresh calc in Worker. Idempotent per engine+fingerprint.
 * Falls back to main-thread unbounded calc if Worker fails.
 */
export function scheduleUserIndicatorCalc(
  engineName: string,
  source: string,
  bars: UserBar[],
): void {
  if (typeof window === "undefined") return;
  const fp = fingerprintUserBars(bars);
  const jobKey = `${engineName}:${fp}`;
  if (inflight.has(jobKey)) return;
  if (getCachedUserIndicatorCalc(engineName, bars)) return;

  inflight.add(jobKey);
  void (async () => {
    try {
      const res = await post(
        { kind: "calc", source, bars },
        DEFAULT_TIMEOUT_MS,
      );
      if (res.ok && res.kind === "calc") {
        storeCache(engineName, bars, res.rows);
        return;
      }
      // Sync unbounded fallback (may hitch once; better than empty forever).
      try {
        const compiled = compileUserIndicatorSource(source);
        const rows = compiled.calcUnbounded(bars);
        storeCache(engineName, bars, rows);
      } catch {
        /* leave empty — chart shows blank series */
      }
    } finally {
      inflight.delete(jobKey);
    }
  })();
}

export type ValidateUserIndicatorAsyncResult = {
  ok: boolean;
  error?: string;
  line?: number;
  column?: number;
};

/** Async validate for the custom-indicator editor (Worker first). */
export async function validateUserIndicatorSourceAsync(
  source: string,
): Promise<ValidateUserIndicatorAsyncResult> {
  const res = await post({ kind: "validate", source }, DEFAULT_TIMEOUT_MS);
  if (res.ok && res.kind === "validate") return { ok: true };
  if (res.ok === false && res.error !== "no-worker" && res.error !== "timeout") {
    return {
      ok: false,
      error: res.error,
      line: res.line,
      column: res.column,
    };
  }
  const local = validateUserIndicatorSource(source);
  return local.ok
    ? { ok: true }
    : {
        ok: false,
        error: local.error ?? "validate failed",
        line: local.line,
        column: local.column,
      };
}

/** Test helper */
export function resetUserIndicatorWorkerCache() {
  calcCache.clear();
  inflight.clear();
  discardWorker();
  settleAllError("reset");
}
