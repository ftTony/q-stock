/** Shared shape for User.chartPrefs JSON. */

export const MAX_INDICATOR_FAVORITES = 32;

export type UserChartPrefs = {
  indicatorFavorites: string[];
  updatedAt: string;
};

export function normalizeChartPrefs(raw: unknown): UserChartPrefs {
  const empty: UserChartPrefs = {
    indicatorFavorites: [],
    updatedAt: new Date(0).toISOString(),
  };
  if (!raw || typeof raw !== "object") return empty;
  const obj = raw as Record<string, unknown>;
  const ids = Array.isArray(obj.indicatorFavorites)
    ? obj.indicatorFavorites
        .filter((v): v is string => typeof v === "string" && v.length > 0)
        .slice(0, MAX_INDICATOR_FAVORITES)
    : [];
  const updatedAt =
    typeof obj.updatedAt === "string" && obj.updatedAt.length > 0
      ? obj.updatedAt
      : empty.updatedAt;
  return { indicatorFavorites: ids, updatedAt };
}
