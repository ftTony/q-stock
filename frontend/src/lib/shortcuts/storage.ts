import { cloneDefaultKeymap, SHORTCUT_ACTIONS } from "@/lib/shortcuts/defaults";
import { chordsEqual, isForbiddenChord } from "@/lib/shortcuts/chord";
import type {
  ShortcutActionId,
  ShortcutChord,
  ShortcutKeymap,
} from "@/lib/shortcuts/types";

export const SHORTCUT_STORAGE_KEY = "qstock.symbolShortcuts.v1";

export type ShortcutConflict = {
  chord: ShortcutChord;
  actionIds: ShortcutActionId[];
};

export function mergeKeymap(
  overrides: Partial<ShortcutKeymap> | null | undefined,
): ShortcutKeymap {
  const base = cloneDefaultKeymap();
  if (!overrides) return base;
  for (const meta of SHORTCUT_ACTIONS) {
    const v = overrides[meta.id];
    if (typeof v === "string" && v.trim()) {
      base[meta.id] = v.trim().toLowerCase();
    }
  }
  return base;
}

export function findConflicts(map: ShortcutKeymap): ShortcutConflict[] {
  const byChord = new Map<string, ShortcutActionId[]>();
  for (const meta of SHORTCUT_ACTIONS) {
    const c = map[meta.id].toLowerCase();
    const list = byChord.get(c) ?? [];
    list.push(meta.id);
    byChord.set(c, list);
  }
  const out: ShortcutConflict[] = [];
  for (const [chord, actionIds] of byChord) {
    if (actionIds.length > 1) out.push({ chord, actionIds });
  }
  return out;
}

export function validateBinding(
  map: ShortcutKeymap,
  actionId: ShortcutActionId,
  chord: ShortcutChord,
): { ok: true } | { ok: false; reason: "forbidden" | "conflict"; conflictWith?: ShortcutActionId } {
  const normalized = chord.trim().toLowerCase();
  if (!normalized || isForbiddenChord(normalized)) {
    return { ok: false, reason: "forbidden" };
  }
  for (const meta of SHORTCUT_ACTIONS) {
    if (meta.id === actionId) continue;
    if (chordsEqual(map[meta.id], normalized)) {
      return { ok: false, reason: "conflict", conflictWith: meta.id };
    }
  }
  return { ok: true };
}

export function actionForChord(
  map: ShortcutKeymap,
  chord: ShortcutChord,
): ShortcutActionId | null {
  const needle = chord.toLowerCase();
  for (const meta of SHORTCUT_ACTIONS) {
    if (chordsEqual(map[meta.id], needle)) return meta.id;
  }
  return null;
}

export function readShortcutOverrides(): Partial<ShortcutKeymap> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SHORTCUT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Partial<ShortcutKeymap> = {};
    for (const meta of SHORTCUT_ACTIONS) {
      const v = (parsed as Record<string, unknown>)[meta.id];
      if (typeof v === "string" && v.trim()) {
        out[meta.id] = v.trim().toLowerCase();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function writeShortcutOverrides(overrides: Partial<ShortcutKeymap>): void {
  if (typeof window === "undefined") return;
  try {
    const defaults = cloneDefaultKeymap();
    const slim: Partial<ShortcutKeymap> = {};
    for (const meta of SHORTCUT_ACTIONS) {
      const v = overrides[meta.id];
      if (typeof v === "string" && v.trim()) {
        const n = v.trim().toLowerCase();
        if (n !== defaults[meta.id]) slim[meta.id] = n;
      }
    }
    if (Object.keys(slim).length === 0) {
      window.localStorage.removeItem(SHORTCUT_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(slim));
    }
  } catch {
    /* ignore quota */
  }
}

export function readEffectiveKeymap(): ShortcutKeymap {
  return mergeKeymap(readShortcutOverrides());
}

export function resetShortcutOverrides(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SHORTCUT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function setActionChord(
  actionId: ShortcutActionId,
  chord: ShortcutChord,
): { ok: true; map: ShortcutKeymap } | { ok: false; reason: "forbidden" | "conflict"; conflictWith?: ShortcutActionId } {
  const current = readEffectiveKeymap();
  const check = validateBinding(current, actionId, chord);
  if (!check.ok) return check;
  const overrides = readShortcutOverrides();
  overrides[actionId] = chord.trim().toLowerCase();
  const next = mergeKeymap(overrides);
  // Re-validate full map (should pass)
  if (findConflicts(next).length) {
    return { ok: false, reason: "conflict" };
  }
  writeShortcutOverrides(overrides);
  return { ok: true, map: next };
}

export function clearActionOverride(actionId: ShortcutActionId): ShortcutKeymap {
  const overrides = readShortcutOverrides();
  delete overrides[actionId];
  writeShortcutOverrides(overrides);
  return mergeKeymap(overrides);
}
