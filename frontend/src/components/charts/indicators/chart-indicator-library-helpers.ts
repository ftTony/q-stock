import type { IndicatorCatalogEntry } from "@/components/charts/indicators/chart-indicator-catalog";
import type { IndicatorFamily } from "@/components/charts/indicators/chart-indicator-catalog";

export const FAMILY_LABEL_KEY: Record<IndicatorFamily, string> = {
  trend: "indicatorFamilyTrend",
  momentum: "indicatorFamilyMomentum",
  volatility: "indicatorFamilyVolatility",
  volume: "indicatorFamilyVolume",
};

export function flagOn(
  flags: Record<string, boolean>,
  id: string,
): boolean {
  return Boolean(flags[id]);
}

export function normalizeQuery(q: string): string {
  return q.trim().toLowerCase();
}

export function matchesQuery(
  row: IndicatorCatalogEntry,
  q: string,
  localizedName: string,
): boolean {
  if (!q) return true;
  return (
    row.shortLabel.toLowerCase().includes(q) ||
    row.id.toLowerCase().includes(q) ||
    row.engineName.toLowerCase().includes(q) ||
    localizedName.toLowerCase().includes(q)
  );
}

export function navItemClass(active: boolean) {
  return `flex h-8 w-full items-center justify-between gap-2 border-l-2 px-2.5 text-left text-[13px] ${
    active
      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)] font-medium"
      : "border-transparent text-[var(--foreground)] hover:bg-[var(--surface-2)]"
  }`;
}
