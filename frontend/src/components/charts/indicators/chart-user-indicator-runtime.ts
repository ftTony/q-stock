/**
 * Compile / run user indicator scripts with the fixed helper API.
 * Chart path is synchronous (klinecharts calc); best-effort sandbox.
 * Heavy / timed-out work can run in `user-indicator.worker.ts`.
 */

import {
  createUserIndicatorApi,
  type UserIndicatorApi,
} from "@/components/charts/indicators/chart-user-indicator-api";
import type { UserIndicatorPane } from "@/components/charts/indicators/chart-user-indicator-types";

export type UserBar = {
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export type UserCalcFn = (
  bars: UserBar[],
  api: UserIndicatorApi,
) => Array<Record<string, number | null | undefined>>;

export type CompiledUserIndicator = {
  calc: (bars: UserBar[]) => Array<Record<string, number | null | undefined>>;
  /** Unbounded calc for Worker / tests (no main-thread time budget). */
  calcUnbounded: (
    bars: UserBar[],
  ) => Array<Record<string, number | null | undefined>>;
  pane: UserIndicatorPane;
  figures: Array<{ key: string; title: string; type: string }>;
};

export const USER_INDICATOR_TIME_BUDGET_MS = 200;

export const USER_INDICATOR_CACHE_READY_EVENT =
  "qstock:user-indicator-cache-ready";

function stripExports(source: string): string {
  return source
    .replace(/\bexport\s+async\s+function\b/g, "async function")
    .replace(/\bexport\s+function\b/g, "function")
    .replace(/\bexport\s+const\b/g, "const")
    .replace(/\bexport\s+let\b/g, "let")
    .replace(/\bexport\s+var\b/g, "var")
    .replace(/\bexport\s+default\b/g, "");
}

function assertRows(
  out: unknown,
  barsLen: number,
): Array<Record<string, number | null | undefined>> {
  if (!Array.isArray(out) || out.length !== barsLen) {
    throw new Error("calc must return an array with one entry per bar");
  }
  return out as Array<Record<string, number | null | undefined>>;
}

/** Lines before user source inside `new Function` body (for error mapping). */
export const USER_INDICATOR_FUNCTION_PREAMBLE_LINES = 7;

function buildUserIndicatorFunctionBody(source: string): string {
  return `
    "use strict";
    const fetch = undefined;
    const XMLHttpRequest = undefined;
    const WebSocket = undefined;
    const Worker = undefined;
    const importScripts = undefined;
    ${stripExports(source)}
    if (typeof calc !== "function") {
      throw new Error("Missing function calc(bars, api)");
    }
    return {
      calc: calc,
      meta: typeof meta !== "undefined" ? meta : null,
    };
  `;
}

/** Map engine line (1-based in Function body) to user-source line when possible. */
export function mapUserIndicatorErrorLocation(
  err: unknown,
): { line?: number; column?: number } {
  const preamble = USER_INDICATOR_FUNCTION_PREAMBLE_LINES;
  if (err && typeof err === "object") {
    const e = err as {
      lineNumber?: number;
      columnNumber?: number;
      stack?: string;
    };
    if (typeof e.lineNumber === "number" && e.lineNumber > preamble) {
      return {
        line: e.lineNumber - preamble,
        column:
          typeof e.columnNumber === "number" ? e.columnNumber : undefined,
      };
    }
    const stack = e.stack ?? "";
    const m =
      stack.match(/<anonymous>:(\d+):(\d+)/) ||
      stack.match(/Function[^:]*:(\d+):(\d+)/);
    if (m) {
      const line = Number(m[1]) - preamble;
      if (line >= 1) return { line, column: Number(m[2]) };
    }
  }
  return {};
}

export type ValidateUserIndicatorResult = {
  ok: boolean;
  error?: string;
  /** 1-based line in user source when known. */
  line?: number;
  column?: number;
  compiled?: CompiledUserIndicator;
};

/** Compile user source into calc + meta. Throws on syntax / missing calc. */
export function compileUserIndicatorSource(
  source: string,
): CompiledUserIndicator {
  const api = createUserIndicatorApi();
  const body = buildUserIndicatorFunctionBody(source);
  // eslint-disable-next-line no-new-func -- intentional user-script compile
  const factory = new Function("api", body);
  const result = factory(api) as {
    calc: UserCalcFn;
    meta: {
      pane?: string;
      figures?: Array<{ key: string; title?: string; type?: string }>;
    } | null;
  };

  const pane: UserIndicatorPane =
    result.meta?.pane === "candle" ? "candle" : "separate";
  const figures =
    result.meta?.figures?.map((f) => ({
      key: String(f.key),
      title: f.title ? String(f.title) : `${f.key}: `,
      type: f.type ? String(f.type) : "line",
    })) ?? [{ key: "v", title: "V: ", type: "line" }];

  const userCalc = result.calc;

  const calcUnbounded = (bars: UserBar[]) =>
    assertRows(userCalc(bars, api), bars.length);

  const calc = (bars: UserBar[]) => {
    const started = Date.now();
    const out = calcUnbounded(bars);
    if (Date.now() - started > USER_INDICATOR_TIME_BUDGET_MS) {
      throw new Error("Indicator calc exceeded time budget");
    }
    return out;
  };

  return { calc, calcUnbounded, pane, figures };
}

export function validateUserIndicatorSource(
  source: string,
): ValidateUserIndicatorResult {
  try {
    const sample: UserBar[] = [
      { open: 1, high: 2, low: 0.5, close: 1.5, volume: 100 },
      { open: 1.5, high: 2.5, low: 1, close: 2, volume: 110 },
      { open: 2, high: 3, low: 1.5, close: 2.5, volume: 120 },
    ];
    while (sample.length < 25) {
      const last = sample[sample.length - 1];
      sample.push({
        open: last.close,
        high: last.close + 0.5,
        low: last.close - 0.5,
        close: last.close + 0.1,
        volume: 100,
      });
    }
    const compiled = compileUserIndicatorSource(source);
    compiled.calcUnbounded(sample);
    return { ok: true, compiled };
  } catch (e) {
    const loc = mapUserIndicatorErrorLocation(e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
      ...loc,
    };
  }
}

/** Fingerprint bars for Worker cache keys (no full-array stringify). */
export function fingerprintUserBars(bars: UserBar[]): string {
  if (!bars.length) return "0";
  const first = bars[0];
  const mid = bars[Math.floor(bars.length / 2)];
  const last = bars[bars.length - 1];
  return [
    bars.length,
    first.close,
    mid.close,
    last.close,
    first.volume ?? 0,
    last.volume ?? 0,
  ].join("|");
}
