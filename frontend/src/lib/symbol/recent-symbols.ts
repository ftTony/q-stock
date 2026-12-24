import type { AssetType } from "@/lib/types";

export type RecentSymbol = {
  symbol: string;
  assetType: AssetType;
  /** Optional display alias; identity remains symbol+assetType. */
  label?: string;
};

export const RECENT_SYMBOLS_KEY = "qstock.recentSymbols.v1";
/** Soft cap: enough for desk switching; keeps profile fetches + DOM bounded. */
export const RECENT_SYMBOLS_CAP = 24;

const ASSET_TYPES: ReadonlySet<string> = new Set([
  "stock",
  "hk",
  "crypto",
  "cn",
]);

let memory: RecentSymbol[] | null = null;
const listeners = new Set<() => void>();

export function recentIdentityKey(item: Pick<RecentSymbol, "symbol" | "assetType">): string {
  return `${item.assetType}:${item.symbol}`;
}

function normalizeLabel(label: string | null | undefined): string | undefined {
  if (label == null) return undefined;
  const trimmed = label.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 32) : undefined;
}

function cloneRow(item: RecentSymbol): RecentSymbol {
  const label = normalizeLabel(item.label);
  return label
    ? { symbol: item.symbol, assetType: item.assetType, label }
    : { symbol: item.symbol, assetType: item.assetType };
}

/**
 * Stable open order: existing tabs keep their place (selection does not jump
 * to first). New identities append at the end; overflow drops the oldest
 * (leftmost) entries.
 */
export function pushRecentSymbol(
  list: readonly RecentSymbol[],
  item: RecentSymbol,
  cap: number = RECENT_SYMBOLS_CAP,
): RecentSymbol[] {
  const key = recentIdentityKey(item);
  const index = list.findIndex((row) => recentIdentityKey(row) === key);
  if (index >= 0) {
    const existing = list[index];
    if (!existing) return [...list];
    if (item.label == null) return [...list];
    const nextLabel = normalizeLabel(item.label) ?? existing.label;
    if ((existing.label ?? "") === (nextLabel ?? "")) return [...list];
    return list.map((row, i) =>
      i === index
        ? cloneRow({
            symbol: row.symbol,
            assetType: row.assetType,
            label: nextLabel,
          })
        : row,
    );
  }
  const next = [...list, cloneRow(item)];
  const limit = Math.max(0, cap);
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function removeRecentSymbol(
  list: readonly RecentSymbol[],
  item: Pick<RecentSymbol, "symbol" | "assetType">,
): RecentSymbol[] {
  const key = recentIdentityKey(item);
  return list.filter((row) => recentIdentityKey(row) !== key);
}

/**
 * Cycle to the previous/next recent tab (wraps). Null when fewer than 2 tabs
 * or the current identity is not in the list.
 */
export function adjacentRecentSymbol(
  list: readonly RecentSymbol[],
  current: Pick<RecentSymbol, "symbol" | "assetType">,
  delta: -1 | 1,
): RecentSymbol | null {
  if (list.length < 2) return null;
  const key = recentIdentityKey(current);
  const index = list.findIndex((row) => recentIdentityKey(row) === key);
  if (index < 0) return null;
  const next = list[(index + delta + list.length) % list.length];
  return next ?? null;
}

export function moveRecentSymbolInList(
  list: readonly RecentSymbol[],
  item: Pick<RecentSymbol, "symbol" | "assetType">,
  delta: -1 | 1,
): RecentSymbol[] {
  const key = recentIdentityKey(item);
  const index = list.findIndex((row) => recentIdentityKey(row) === key);
  if (index < 0) return [...list];
  const target = index + delta;
  if (target < 0 || target >= list.length) return [...list];
  const next = [...list];
  const [row] = next.splice(index, 1);
  if (!row) return [...list];
  next.splice(target, 0, row);
  return next;
}

export function renameRecentSymbolInList(
  list: readonly RecentSymbol[],
  item: Pick<RecentSymbol, "symbol" | "assetType">,
  label: string | null,
): RecentSymbol[] {
  const key = recentIdentityKey(item);
  const nextLabel = normalizeLabel(label);
  return list.map((row) => {
    if (recentIdentityKey(row) !== key) return row;
    return nextLabel
      ? { symbol: row.symbol, assetType: row.assetType, label: nextLabel }
      : { symbol: row.symbol, assetType: row.assetType };
  });
}

export function keepOnlyRecentSymbol(
  list: readonly RecentSymbol[],
  item: Pick<RecentSymbol, "symbol" | "assetType">,
): RecentSymbol[] {
  const key = recentIdentityKey(item);
  return list.filter((row) => recentIdentityKey(row) === key).slice(0, 1);
}

function isRecentSymbol(value: unknown): value is RecentSymbol {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<RecentSymbol>;
  if (
    typeof row.symbol !== "string" ||
    row.symbol.length === 0 ||
    typeof row.assetType !== "string" ||
    !ASSET_TYPES.has(row.assetType)
  ) {
    return false;
  }
  if (row.label != null && typeof row.label !== "string") return false;
  return true;
}

function readStorage(): RecentSymbol[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SYMBOLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: RecentSymbol[] = [];
    const seen = new Set<string>();
    for (const row of parsed) {
      if (!isRecentSymbol(row)) continue;
      const key = recentIdentityKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(cloneRow(row));
      if (out.length >= RECENT_SYMBOLS_CAP) break;
    }
    return out;
  } catch {
    return [];
  }
}

function writeStorage(list: RecentSymbol[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_SYMBOLS_KEY, JSON.stringify(list));
  } catch {
    /* ignore quota / private mode */
  }
}

function ensureMemory(): RecentSymbol[] {
  if (memory == null) memory = readStorage();
  return memory;
}

function commit(next: RecentSymbol[]) {
  memory = next;
  writeStorage(next);
  for (const listener of listeners) listener();
}

function sameList(a: readonly RecentSymbol[], b: readonly RecentSymbol[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const left = a[i];
    const right = b[i];
    if (!left || !right) return false;
    if (
      recentIdentityKey(left) !== recentIdentityKey(right) ||
      (left.label ?? "") !== (right.label ?? "")
    ) {
      return false;
    }
  }
  return true;
}

export function listRecentSymbols(): RecentSymbol[] {
  return ensureMemory();
}

export function recordRecentSymbol(item: RecentSymbol): void {
  if (!item.symbol || !ASSET_TYPES.has(item.assetType)) return;
  const current = ensureMemory();
  const key = recentIdentityKey(item);
  // Already open — keep strip order; active styling follows currentSymbol.
  if (current.some((row) => recentIdentityKey(row) === key)) return;
  commit(pushRecentSymbol(current, item));
}

export function dismissRecentSymbol(
  item: Pick<RecentSymbol, "symbol" | "assetType">,
): void {
  const current = ensureMemory();
  const next = removeRecentSymbol(current, item);
  if (next.length === current.length) return;
  commit(next);
}

export function dismissOtherRecentSymbols(
  item: Pick<RecentSymbol, "symbol" | "assetType">,
): void {
  const current = ensureMemory();
  const next = keepOnlyRecentSymbol(current, item);
  if (sameList(current, next)) return;
  commit(next);
}

export function moveRecentSymbol(
  item: Pick<RecentSymbol, "symbol" | "assetType">,
  delta: -1 | 1,
): void {
  const current = ensureMemory();
  const next = moveRecentSymbolInList(current, item, delta);
  if (sameList(current, next)) return;
  commit(next);
}

export function renameRecentSymbol(
  item: Pick<RecentSymbol, "symbol" | "assetType">,
  label: string | null,
): void {
  const current = ensureMemory();
  const next = renameRecentSymbolInList(current, item, label);
  if (sameList(current, next)) return;
  commit(next);
}

export function subscribeRecentSymbols(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test / HMR helper — clears in-memory cache so next read hits storage. */
export function resetRecentSymbolsMemoryForTests(): void {
  memory = null;
}
