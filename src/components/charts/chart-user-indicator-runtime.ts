/**
 * Compile / run user indicator scripts with the fixed helper API.
 * Chart path is synchronous (klinecharts calc); best-effort sandbox.
 */

import {
  createUserIndicatorApi,
  type UserIndicatorApi,
} from "@/components/charts/chart-user-indicator-api";
import type { UserIndicatorPane } from "@/components/charts/chart-user-indicator-types";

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
  pane: UserIndicatorPane;
  figures: Array<{ key: string; title: string; type: string }>;
};

const TIME_BUDGET_MS = 200;

function stripExports(source: string): string {
  return source
    .replace(/\bexport\s+async\s+function\b/g, "async function")
    .replace(/\bexport\s+function\b/g, "function")
    .replace(/\bexport\s+const\b/g, "const")
    .replace(/\bexport\s+let\b/g, "let")
    .replace(/\bexport\s+var\b/g, "var")
    .replace(/\bexport\s+default\b/g, "");
}

/** Compile user source into calc + meta. Throws on syntax / missing calc. */
export function compileUserIndicatorSource(
  source: string,
): CompiledUserIndicator {
  const api = createUserIndicatorApi();
  const body = `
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
  const calc = (bars: UserBar[]) => {
    const started = Date.now();
    const out = userCalc(bars, api);
    if (Date.now() - started > TIME_BUDGET_MS) {
      throw new Error("Indicator calc exceeded time budget");
    }
    if (!Array.isArray(out) || out.length !== bars.length) {
      throw new Error("calc must return an array with one entry per bar");
    }
    return out;
  };

  return { calc, pane, figures };
}

export function validateUserIndicatorSource(source: string): {
  ok: boolean;
  error?: string;
  compiled?: CompiledUserIndicator;
} {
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
    compiled.calc(sample);
    return { ok: true, compiled };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}
