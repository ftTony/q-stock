/**
 * Dynamically register user scripts with klinecharts.
 * Sync calc uses a time budget; overruns schedule Worker precompute + cache.
 */

import {
  compileUserIndicatorSource,
  USER_INDICATOR_TIME_BUDGET_MS,
  type UserBar,
} from "@/components/charts/indicators/chart-user-indicator-runtime";
import { listUserChartIndicators } from "@/components/charts/indicators/chart-user-indicator-store";
import {
  getCachedUserIndicatorCalc,
  putCachedUserIndicatorCalc,
  scheduleUserIndicatorCalc,
} from "@/components/charts/indicators/user-indicator-worker-client";
import {
  userIndicatorEngineName,
  type UserChartIndicatorScript,
} from "@/components/charts/indicators/chart-user-indicator-types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterIndicator = (template: any) => unknown;

const registered = new Set<string>();

function registerOne(register: RegisterIndicator, script: UserChartIndicatorScript) {
  if (script.lang !== "ts") return;
  const engineName = userIndicatorEngineName(script.id);
  let compiled;
  try {
    compiled = compileUserIndicatorSource(script.source);
  } catch {
    return;
  }
  const pane = script.pane || compiled.pane;
  try {
    register({
      name: engineName,
      shortName: script.shortLabel || "CUST",
      series: pane === "candle" ? "price" : "normal",
      calcParams: [],
      figures: compiled.figures,
      calc: (dataList: UserBar[]) => {
        const cached = getCachedUserIndicatorCalc(engineName, dataList);
        if (cached) return cached;
        try {
          const started = Date.now();
          // Unbounded so we can keep rows if the soft budget is exceeded.
          const rows = compiled.calcUnbounded(dataList);
          if (Date.now() - started > USER_INDICATOR_TIME_BUDGET_MS) {
            // Paid once on main thread — cache for next sync; do not discard.
            putCachedUserIndicatorCalc(engineName, dataList, rows);
          }
          return rows;
        } catch {
          scheduleUserIndicatorCalc(engineName, script.source, dataList);
          return dataList.map(() => ({}));
        }
      },
    });
    registered.add(engineName);
  } catch {
    /* already registered — klinecharts may throw; ignore */
    registered.add(engineName);
  }
}

/** Register all cached TS user scripts (idempotent per engine name set). */
export function ensureUserIndicators(registerIndicator: RegisterIndicator) {
  for (const script of listUserChartIndicators()) {
    const name = userIndicatorEngineName(script.id);
    if (registered.has(name)) continue;
    registerOne(registerIndicator, script);
  }
}

/** Force re-register after edit (clears in-memory skip set for that id). */
export function reregisterUserIndicator(
  registerIndicator: RegisterIndicator,
  script: UserChartIndicatorScript,
) {
  const name = userIndicatorEngineName(script.id);
  registered.delete(name);
  registerOne(registerIndicator, script);
}

export function resetUserIndicatorRegistry() {
  registered.clear();
}

/** @deprecated use resetUserIndicatorRegistry */
export function resetUserIndicatorRegistryForTests() {
  resetUserIndicatorRegistry();
}

export const USER_INDICATORS_CHANGED_EVENT = "qstock:user-indicators-changed";

export function notifyUserIndicatorsChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(USER_INDICATORS_CHANGED_EVENT));
}
