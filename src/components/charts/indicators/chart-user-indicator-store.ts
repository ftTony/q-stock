/**
 * Custom indicator scripts — localStorage cache + cloud sync (LWW).
 */

import {
  MAX_USER_CHART_INDICATORS,
  MAX_USER_CHART_INDICATOR_SOURCE,
} from "@/lib/chart/user-chart-indicator-limits";
import {
  DEFAULT_TS_TEMPLATE,
  type UserChartIndicatorScript,
  type UserIndicatorLang,
  type UserIndicatorPane,
} from "@/components/charts/indicators/chart-user-indicator-types";
import { apiFetchJson } from "@/lib/api/client";

const STORAGE_KEY = "qstock.userChartIndicators.v1";

type CacheFile = {
  items: UserChartIndicatorScript[];
};

/** In-memory fallback when localStorage is unavailable (SSR / vitest). */
let memoryCache: UserChartIndicatorScript[] = [];

function readCache(): UserChartIndicatorScript[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return memoryCache;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryCache;
    const parsed = JSON.parse(raw) as CacheFile;
    if (!Array.isArray(parsed.items)) return memoryCache;
    memoryCache = parsed.items.filter(
      (row) =>
        row &&
        typeof row.id === "string" &&
        typeof row.source === "string" &&
        typeof row.name === "string",
    );
    return memoryCache;
  } catch {
    return memoryCache;
  }
}

function writeCache(items: UserChartIndicatorScript[]) {
  memoryCache = items;
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items } satisfies CacheFile),
    );
  } catch {
    /* quota */
  }
}

function mergeLww(
  local: UserChartIndicatorScript[],
  remote: UserChartIndicatorScript[],
): UserChartIndicatorScript[] {
  const map = new Map<string, UserChartIndicatorScript>();
  for (const row of local) map.set(row.id, row);
  for (const row of remote) {
    const prev = map.get(row.id);
    if (!prev) {
      map.set(row.id, { ...row, dirty: false });
      continue;
    }
    const prevT = Date.parse(prev.updatedAt) || 0;
    const nextT = Date.parse(row.updatedAt) || 0;
    if (prev.dirty && prevT >= nextT) {
      map.set(row.id, prev);
    } else {
      map.set(row.id, { ...row, dirty: false });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0),
  );
}

export function listUserChartIndicators(): UserChartIndicatorScript[] {
  return readCache();
}

export function getUserChartIndicator(
  id: string,
): UserChartIndicatorScript | undefined {
  return readCache().find((r) => r.id === id);
}

export function createLocalUserChartIndicator(input?: {
  name?: string;
  shortLabel?: string;
  lang?: UserIndicatorLang;
  pane?: UserIndicatorPane;
  source?: string;
}): UserChartIndicatorScript {
  const items = readCache();
  if (items.length >= MAX_USER_CHART_INDICATORS) {
    throw new Error("limit");
  }
  const now = new Date().toISOString();
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 24)
      : `tmp${Date.now()}`;
  const seq = items.length + 1;
  const row: UserChartIndicatorScript = {
    id,
    // Numbered defaults so the library list is distinguishable before rename.
    name: input?.name?.trim() || `Custom ${seq}`,
    shortLabel: input?.shortLabel?.trim() || `C${seq}`,
    lang: input?.lang ?? "ts",
    pane: input?.pane ?? "separate",
    source: input?.source ?? DEFAULT_TS_TEMPLATE,
    updatedAt: now,
    createdAt: now,
    dirty: true,
  };
  if (row.source.length > MAX_USER_CHART_INDICATOR_SOURCE) {
    throw new Error("source_too_large");
  }
  writeCache([row, ...items]);
  return row;
}

export function upsertLocalUserChartIndicator(
  patch: Omit<UserChartIndicatorScript, "dirty"> & { dirty?: boolean },
): UserChartIndicatorScript {
  if (patch.source.length > MAX_USER_CHART_INDICATOR_SOURCE) {
    throw new Error("source_too_large");
  }
  const items = readCache();
  const idx = items.findIndex((r) => r.id === patch.id);
  const now = new Date().toISOString();
  const next: UserChartIndicatorScript = {
    ...patch,
    updatedAt: patch.updatedAt || now,
    dirty: patch.dirty ?? true,
  };
  if (idx >= 0) {
    items[idx] = next;
  } else {
    if (items.length >= MAX_USER_CHART_INDICATORS) throw new Error("limit");
    items.unshift(next);
  }
  writeCache(items);
  return next;
}

export function removeLocalUserChartIndicator(id: string) {
  writeCache(readCache().filter((r) => r.id !== id));
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;

export async function pullUserChartIndicatorsFromCloud(): Promise<
  UserChartIndicatorScript[]
> {
  try {
    const data = await apiFetchJson<{ items?: UserChartIndicatorScript[] }>(
      "/api/user/chart-indicators",
    );
    const remote = Array.isArray(data.items) ? data.items : [];
    const merged = mergeLww(readCache(), remote);
    writeCache(merged.map((r) => ({ ...r, dirty: r.dirty ?? false })));
    return readCache();
  } catch (err) {
    const status = (err as Error & { status?: number }).status;
    if (status === 401) return readCache();
    throw new Error("pull_failed");
  }
}

async function pushOne(row: UserChartIndicatorScript): Promise<UserChartIndicatorScript> {
  try {
    const data = await apiFetchJson<{ item: UserChartIndicatorScript }>(
      "/api/user/chart-indicators",
      {
        method: "PUT",
        body: JSON.stringify({
          id: row.id,
          name: row.name,
          shortLabel: row.shortLabel,
          lang: row.lang,
          pane: row.pane,
          source: row.source,
          updatedAt: row.updatedAt,
        }),
      },
    );
    const saved = { ...data.item, dirty: false };
    const items = readCache().map((r) => (r.id === row.id ? saved : r));
    if (!items.some((r) => r.id === saved.id)) items.unshift(saved);
    writeCache(items);
    return saved;
  } catch (err) {
    const status = (err as Error & { status?: number }).status;
    if (status === 401) throw new Error("unauthorized");
    throw new Error("push_failed");
  }
}

export function schedulePushDirtyUserChartIndicators() {
  if (typeof window === "undefined") return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void flushDirtyUserChartIndicators();
  }, 400);
}

export async function flushDirtyUserChartIndicators(): Promise<void> {
  const dirty = readCache().filter((r) => r.dirty);
  for (const row of dirty) {
    try {
      await pushOne(row);
    } catch {
      /* keep dirty */
    }
  }
}

export async function deleteUserChartIndicatorCloud(id: string): Promise<void> {
  removeLocalUserChartIndicator(id);
  try {
    await apiFetchJson<{ ok?: boolean }>(
      `/api/user/chart-indicators?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  } catch (err) {
    const status = (err as Error & { status?: number }).status;
    if (status === 401 || status === 404) return;
    throw new Error("delete_failed");
  }
}

/** Test helper */
export function resetUserChartIndicatorCacheForTests() {
  memoryCache = [];
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
