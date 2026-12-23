import {
  INDICATOR_CATALOG,
  type IndicatorCatalogEntry,
} from "@/components/charts/indicators/chart-indicator-catalog";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { listUserChartIndicators } from "@/components/charts/indicators/chart-user-indicator-store";
import {
  isUserIndicatorFlagId,
  userIndicatorEngineName,
  userIndicatorFlagId,
} from "@/components/charts/indicators/chart-user-indicator-types";

type ChartLike = {
  createIndicator: (
    value: string | { name: string; calcParams?: number[]; paneId?: string },
    isStack?: boolean,
  ) => string | null;
  removeIndicator: (filter: { id: string }) => void;
};

function createFromCatalog(
  chart: ChartLike,
  entry: IndicatorCatalogEntry,
): string | null {
  if (entry.pane === "candle") {
    return chart.createIndicator(
      {
        name: entry.engineName,
        calcParams: entry.calcParams,
        paneId: "candle_pane",
      },
      true,
    );
  }
  if (entry.calcParams) {
    return chart.createIndicator({
      name: entry.engineName,
      calcParams: entry.calcParams,
    });
  }
  return chart.createIndicator(entry.engineName);
}

function createUserIndicator(
  chart: ChartLike,
  engineName: string,
  pane: "candle" | "separate",
): string | null {
  if (pane === "candle") {
    return chart.createIndicator(
      { name: engineName, paneId: "candle_pane" },
      true,
    );
  }
  return chart.createIndicator(engineName);
}

function flagOn(flags: IndicatorFlags, id: string): boolean {
  return Boolean((flags as Record<string, boolean | undefined>)[id]);
}

export type SyncCandleIndicatorsPhase = "alwaysOn" | "full";

/**
 * Schedule alwaysOn sync now, then full sync on the next frame (or microtask).
 * Returns a cancel fn for dispose races.
 */
export function scheduleDeferredUserIndicatorSync(
  syncAlwaysOn: () => void,
  syncFull: () => void,
  schedule: (cb: () => void) => () => void = defaultIndicatorDeferSchedule,
): () => void {
  syncAlwaysOn();
  return schedule(syncFull);
}

function defaultIndicatorDeferSchedule(cb: () => void): () => void {
  if (typeof requestAnimationFrame !== "undefined") {
    const id = requestAnimationFrame(() => cb());
    return () => cancelAnimationFrame(id);
  }
  let cancelled = false;
  const run = () => {
    if (!cancelled) cb();
  };
  if (typeof queueMicrotask === "function") {
    queueMicrotask(run);
  } else {
    Promise.resolve().then(run);
  }
  return () => {
    cancelled = true;
  };
}

/** Create / remove overlay indicators to match toolbar flags + catalog. */
export function syncCandleIndicators(
  chart: ChartLike,
  flags: IndicatorFlags,
  ids: Record<string, string | null>,
  opts?: { phase?: SyncCandleIndicatorsPhase },
) {
  const phase: SyncCandleIndicatorsPhase = opts?.phase ?? "full";
  const ensure = (key: string, create: () => string | null) => {
    if (ids[key]) return;
    ids[key] = create();
  };
  const remove = (key: string) => {
    if (!ids[key]) return;
    chart.removeIndicator({ id: ids[key]! });
    ids[key] = null;
  };

  for (const entry of INDICATOR_CATALOG) {
    if (entry.comingSoon) continue;
    if (entry.alwaysOn) {
      ensure(entry.id, () => createFromCatalog(chart, entry));
      continue;
    }
    if (phase === "alwaysOn") continue;
    if (flagOn(flags, entry.id)) {
      ensure(entry.id, () => createFromCatalog(chart, entry));
    } else {
      remove(entry.id);
    }
  }

  if (phase === "alwaysOn") return;

  const scripts = listUserChartIndicators();
  const liveFlagIds = new Set(
    scripts.map((s) => userIndicatorFlagId(s.id)),
  );

  for (const script of scripts) {
    if (script.lang !== "ts") continue;
    const flagId = userIndicatorFlagId(script.id);
    const engine = userIndicatorEngineName(script.id);
    if (flagOn(flags, flagId)) {
      ensure(flagId, () => createUserIndicator(chart, engine, script.pane));
    } else {
      remove(flagId);
    }
  }

  for (const key of Object.keys(ids)) {
    if (!isUserIndicatorFlagId(key)) continue;
    if (!liveFlagIds.has(key) || !flagOn(flags, key)) {
      remove(key);
    }
  }
}
