/**
 * Indicator favorites — localStorage cache + cloud sync (blob LWW).
 */

import {
  MAX_INDICATOR_FAVORITES,
  type UserChartPrefs,
} from "@/lib/chart/user-chart-prefs";

const STORAGE_KEY = "qstock.indicatorFavorites.v1";
const CAP = MAX_INDICATOR_FAVORITES;

type FavoritesState = {
  ids: string[];
  updatedAt: string;
  dirty: boolean;
};

/** In-memory fallback when localStorage unavailable (SSR / vitest). */
let memory: FavoritesState = {
  ids: [],
  updatedAt: new Date(0).toISOString(),
  dirty: false,
};

function emptyState(): FavoritesState {
  return {
    ids: [],
    updatedAt: new Date(0).toISOString(),
    dirty: false,
  };
}

function normalizeIds(ids: string[]): string[] {
  return ids
    .filter((v) => typeof v === "string" && v.trim().length > 0)
    .map((v) => v.trim())
    .slice(0, CAP);
}

function readState(): FavoritesState {
  if (typeof window === "undefined" || !window.localStorage) {
    return memory;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memory;
    const parsed = JSON.parse(raw) as unknown;
    // Legacy: bare string[]
    if (Array.isArray(parsed)) {
      const migrated: FavoritesState = {
        ids: normalizeIds(parsed.filter((v): v is string => typeof v === "string")),
        updatedAt: new Date().toISOString(),
        dirty: true,
      };
      writeState(migrated);
      return migrated;
    }
    if (!parsed || typeof parsed !== "object") return memory;
    const obj = parsed as Record<string, unknown>;
    const ids = Array.isArray(obj.ids)
      ? normalizeIds(obj.ids.filter((v): v is string => typeof v === "string"))
      : Array.isArray(obj.indicatorFavorites)
        ? normalizeIds(
            obj.indicatorFavorites.filter(
              (v): v is string => typeof v === "string",
            ),
          )
        : [];
    const updatedAt =
      typeof obj.updatedAt === "string" && obj.updatedAt.length > 0
        ? obj.updatedAt
        : new Date(0).toISOString();
    memory = {
      ids,
      updatedAt,
      dirty: Boolean(obj.dirty),
    };
    return memory;
  } catch {
    return memory;
  }
}

function writeState(next: FavoritesState) {
  memory = {
    ids: normalizeIds(next.ids),
    updatedAt: next.updatedAt,
    dirty: next.dirty,
  };
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch {
    /* quota / private mode */
  }
}

function mergeLww(
  local: FavoritesState,
  remote: UserChartPrefs,
): FavoritesState {
  const remoteT = Date.parse(remote.updatedAt) || 0;
  const localT = Date.parse(local.updatedAt) || 0;
  if (local.dirty && localT >= remoteT) return local;
  return {
    ids: normalizeIds(remote.indicatorFavorites),
    updatedAt: remote.updatedAt,
    dirty: false,
  };
}

export function listIndicatorFavorites(): string[] {
  return readState().ids;
}

export function isIndicatorFavorite(id: string): boolean {
  return readState().ids.includes(id);
}

export function toggleIndicatorFavorite(id: string): string[] {
  const trimmed = id.trim();
  if (!trimmed) return readState().ids;
  const cur = readState();
  const ids = cur.ids.includes(trimmed)
    ? cur.ids.filter((x) => x !== trimmed)
    : [...cur.ids, trimmed].slice(-CAP);
  writeState({
    ids,
    updatedAt: new Date().toISOString(),
    dirty: true,
  });
  schedulePushFavorites();
  return readState().ids;
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;

export async function pullIndicatorFavoritesFromCloud(): Promise<string[]> {
  try {
    const res = await fetch("/api/user/chart-prefs");
    if (res.status === 401) return readState().ids;
    if (!res.ok) return readState().ids;
    const data = (await res.json()) as { prefs?: UserChartPrefs };
    if (!data.prefs) return readState().ids;
    const merged = mergeLww(readState(), data.prefs);
    writeState(merged);
    if (merged.dirty) schedulePushFavorites();
    return readState().ids;
  } catch {
    return readState().ids;
  }
}

async function pushFavorites(): Promise<void> {
  const cur = readState();
  if (!cur.dirty) return;
  try {
    const res = await fetch("/api/user/chart-prefs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        indicatorFavorites: cur.ids,
        updatedAt: cur.updatedAt,
      }),
    });
    if (res.status === 401) return;
    if (!res.ok) return;
    const data = (await res.json()) as { prefs?: UserChartPrefs };
    if (data.prefs) {
      writeState({
        ids: normalizeIds(data.prefs.indicatorFavorites),
        updatedAt: data.prefs.updatedAt,
        dirty: false,
      });
    } else {
      writeState({ ...cur, dirty: false });
    }
  } catch {
    /* keep dirty */
  }
}

export function schedulePushFavorites() {
  if (typeof window === "undefined") return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void pushFavorites();
  }, 400);
}

/** Test helper */
export function resetIndicatorFavoritesForTests() {
  memory = emptyState();
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
