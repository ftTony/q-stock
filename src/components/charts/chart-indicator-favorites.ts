const STORAGE_KEY = "qstock.indicatorFavorites.v1";
const CAP = 32;

function readRaw(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is string => typeof v === "string" && v.length > 0)
      .slice(0, CAP);
  } catch {
    return [];
  }
}

export function listIndicatorFavorites(): string[] {
  return readRaw();
}

export function isIndicatorFavorite(id: string): boolean {
  return readRaw().includes(id);
}

export function toggleIndicatorFavorite(id: string): string[] {
  const trimmed = id.trim();
  if (!trimmed) return readRaw();
  const cur = readRaw();
  const next = cur.includes(trimmed)
    ? cur.filter((x) => x !== trimmed)
    : [...cur, trimmed].slice(-CAP);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota / private mode */
  }
  return next;
}
