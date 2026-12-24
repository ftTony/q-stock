/**
 * Curated indicator catalog — classic tech indicators (live, toggleable).
 */

import { INDICATOR_CATALOG_ENTRIES } from "./chart-indicator-catalog-data";
import {
  INDICATOR_FAMILIES,
  MAX_USER_INDICATORS,
  type IndicatorCatalogEntry,
  type IndicatorFamily,
} from "./chart-indicator-catalog-types";

export {
  INDICATOR_FAMILIES,
  MAX_USER_INDICATORS,
  indicatorCalcKey,
  indicatorPurposeKey,
  indicatorWhenKey,
  type IndicatorCatalogEntry,
  type IndicatorFamily,
} from "./chart-indicator-catalog-types";

export const INDICATOR_CATALOG: readonly IndicatorCatalogEntry[] =
  INDICATOR_CATALOG_ENTRIES;

export function catalogByFamily(
  family: IndicatorFamily,
): IndicatorCatalogEntry[] {
  return INDICATOR_CATALOG.filter((row) => row.family === family);
}

export function familiesWithEntries(): IndicatorFamily[] {
  return INDICATOR_FAMILIES.filter((f) => catalogByFamily(f).length > 0);
}

export function getCatalogEntry(
  id: string,
): IndicatorCatalogEntry | undefined {
  return INDICATOR_CATALOG.find((row) => row.id === id);
}

export function userToggleableIds(): string[] {
  return INDICATOR_CATALOG.filter((r) => !r.alwaysOn && !r.comingSoon).map(
    (r) => r.id,
  );
}

export function isToggleableIndicatorId(id: string): boolean {
  if (id.startsWith("user_")) return true;
  const entry = getCatalogEntry(id);
  return Boolean(entry && !entry.alwaysOn && !entry.comingSoon);
}

/**
 * Whether enabling `nextId` is allowed given currently enabled user toggles.
 * Unknown / comingSoon ids are rejected. Already-on / alwaysOn always allowed.
 * Custom `user_*` scripts count toward the same concurrent bound.
 */
export function canEnableIndicator(
  enabledUserIds: ReadonlySet<string>,
  nextId: string,
  max: number = MAX_USER_INDICATORS,
): boolean {
  const isUserScript = nextId.startsWith("user_");
  const entry = getCatalogEntry(nextId);
  if (!isUserScript && (!entry || entry.comingSoon)) return false;
  if (entry?.alwaysOn) return true;
  if (enabledUserIds.has(nextId)) return true;
  const count = [...enabledUserIds].filter((id) => {
    if (id.startsWith("user_")) return true;
    const row = getCatalogEntry(id);
    return Boolean(row && !row.alwaysOn && !row.comingSoon);
  }).length;
  return count < max;
}

export function countEnabledUserIndicators(
  flags: Record<string, boolean | undefined>,
): number {
  const catalogCount = userToggleableIds().filter((id) => flags[id]).length;
  const userCount = Object.entries(flags).filter(
    ([id, on]) => on && id.startsWith("user_"),
  ).length;
  return catalogCount + userCount;
}
