import {
  INDICATOR_CATALOG,
  type IndicatorCatalogEntry,
} from "@/components/charts/chart-indicator-catalog";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";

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

function flagOn(flags: IndicatorFlags, id: string): boolean {
  return Boolean((flags as Record<string, boolean | undefined>)[id]);
}

/** Create / remove overlay indicators to match toolbar flags + catalog. */
export function syncCandleIndicators(
  chart: ChartLike,
  flags: IndicatorFlags,
  ids: Record<string, string | null>,
) {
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
    if (flagOn(flags, entry.id)) {
      ensure(entry.id, () => createFromCatalog(chart, entry));
    } else {
      remove(entry.id);
    }
  }
}
