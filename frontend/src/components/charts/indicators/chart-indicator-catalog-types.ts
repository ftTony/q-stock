/**
 * Indicator catalog types (entries live in sibling data file).
 */

export const INDICATOR_FAMILIES = [
  "trend",
  "momentum",
  "volatility",
  "volume",
] as const;

export type IndicatorFamily = (typeof INDICATOR_FAMILIES)[number];

export type IndicatorCatalogEntry = {
  id: string;
  family: IndicatorFamily;
  engineName: string;
  /** Short chip label on toolbar / list. */
  shortLabel: string;
  descriptionKey: string;
  nameKey: string;
  /** Main pane overlay vs sub-pane. */
  pane: "candle" | "separate";
  calcParams?: number[];
  /** Always present on chart (e.g. VOL); not toggled by user bound. */
  alwaysOn?: boolean;
  /** Listed in library only; not wired to chart sync yet. */
  comingSoon?: boolean;
};

/** Soft cap on concurrently enabled user-toggled indicators (excludes alwaysOn). */
export const MAX_USER_INDICATORS = 8;

export function live(
  partial: Omit<IndicatorCatalogEntry, "comingSoon">,
): IndicatorCatalogEntry {
  return partial;
}

/** Library detail: 作用 — derived from descriptionKey naming. */
export function indicatorPurposeKey(entry: IndicatorCatalogEntry): string {
  return entry.descriptionKey.replace(/^indicatorDesc/, "indicatorPurpose");
}

/** Library detail: 计算方式 — derived from descriptionKey naming. */
export function indicatorCalcKey(entry: IndicatorCatalogEntry): string {
  return entry.descriptionKey.replace(/^indicatorDesc/, "indicatorCalc");
}

/** Library detail: 适用场景 — derived from descriptionKey naming. */
export function indicatorWhenKey(entry: IndicatorCatalogEntry): string {
  return entry.descriptionKey.replace(/^indicatorDesc/, "indicatorWhen");
}
