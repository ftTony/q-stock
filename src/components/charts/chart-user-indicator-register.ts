/**
 * Dynamically register user scripts with klinecharts.
 */

import {
  compileUserIndicatorSource,
  type UserBar,
} from "@/components/charts/chart-user-indicator-runtime";
import { listUserChartIndicators } from "@/components/charts/chart-user-indicator-store";
import {
  userIndicatorEngineName,
  type UserChartIndicatorScript,
} from "@/components/charts/chart-user-indicator-types";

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
        try {
          return compiled.calc(dataList);
        } catch {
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
