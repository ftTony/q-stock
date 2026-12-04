import type { ShortcutChord } from "@/lib/shortcuts/types";

const MOD_KEYS = new Set(["Control", "Meta", "Alt", "Shift", "OS"]);

/** Keys that must never be bound (browser / OS reserved). */
const FORBIDDEN_CHORDS = new Set([
  "mod+r",
  "mod+w",
  "mod+t",
  "mod+n",
  "mod+shift+n",
  "mod+shift+t",
  "mod+l",
  "f5",
  "mod+f5",
]);

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

function normalizeKey(key: string): string {
  if (key === " ") return "space";
  if (key === "\\") return "backslash";
  if (key === "/") return "/";
  if (key === "Escape") return "escape";
  if (key === "Backspace") return "backspace";
  if (key === "Enter") return "enter";
  if (key === "Tab") return "tab";
  if (key === "ArrowUp") return "up";
  if (key === "ArrowDown") return "down";
  if (key === "ArrowLeft") return "left";
  if (key === "ArrowRight") return "right";
  if (key.length === 1) return key.toLowerCase();
  return key.toLowerCase();
}

/**
 * Digits via `code` so Shift+1 stays `shift+1` (not `shift+!` on US QWERTY).
 */
function digitFromCode(code: string | undefined): string | null {
  if (!code) return null;
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
  return null;
}

/** Prefer physical brackets so Alt+[ stays `alt+[` on Mac Option layouts. */
function bracketFromCode(code: string | undefined): string | null {
  if (code === "BracketLeft") return "[";
  if (code === "BracketRight") return "]";
  return null;
}

/**
 * Build a platform-agnostic chord from a KeyboardEvent.
 * Uses `mod` for Ctrl (Win/Linux) or Meta (Mac).
 * Returns null for bare modifier presses.
 */
export function eventToChord(e: KeyboardEvent): ShortcutChord | null {
  if (MOD_KEYS.has(e.key)) return null;
  // Some layouts emit `?` for Shift+/ — normalize to our default chord.
  if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
    const parts: string[] = [];
    const mac = isMacPlatform();
    if (mac ? e.metaKey : e.ctrlKey) parts.push("mod");
    if (e.altKey) parts.push("alt");
    parts.push("shift", "/");
    return parts.join("+");
  }
  const parts: string[] = [];
  const mac = isMacPlatform();
  const mod = mac ? e.metaKey : e.ctrlKey;
  if (mod) parts.push("mod");
  // On Mac, Ctrl without Meta is rare for our defaults; still record it.
  if (mac && e.ctrlKey && !e.metaKey) parts.push("ctrl");
  if (e.altKey) parts.push("alt");
  if (e.shiftKey) parts.push("shift");
  parts.push(
    digitFromCode(e.code) ??
      bracketFromCode(e.code) ??
      normalizeKey(e.key),
  );
  return parts.join("+");
}

export function isForbiddenChord(chord: ShortcutChord): boolean {
  return FORBIDDEN_CHORDS.has(chord.toLowerCase());
}

/** Human-readable label for UI (⌘ on Mac, Ctrl on Win). */
export function formatChordLabel(
  chord: ShortcutChord,
  mac: boolean = isMacPlatform(),
): string {
  const parts = chord.split("+");
  return parts
    .map((p) => {
      if (p === "mod") return mac ? "⌘" : "Ctrl";
      if (p === "ctrl") return mac ? "⌃" : "Ctrl";
      if (p === "alt") return mac ? "⌥" : "Alt";
      if (p === "shift") return mac ? "⇧" : "Shift";
      if (p === "backslash") return "\\";
      if (p === "backspace") return mac ? "⌫" : "Backspace";
      if (p === "escape") return "Esc";
      if (p === "space") return "Space";
      if (p === "/") return "/";
      return p.length === 1 ? p.toUpperCase() : p;
    })
    .join(mac ? "" : "+");
}

export function chordsEqual(a: ShortcutChord, b: ShortcutChord): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
