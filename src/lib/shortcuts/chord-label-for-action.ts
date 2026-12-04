import { formatChordLabel } from "@/lib/shortcuts/chord";
import { readEffectiveKeymap } from "@/lib/shortcuts/storage";
import type { ShortcutActionId } from "@/lib/shortcuts/types";

/** Effective chord label for an action (respects user overrides). */
export function chordLabelForAction(
  actionId: ShortcutActionId,
  mac?: boolean,
): string {
  const map = readEffectiveKeymap();
  const chord = map[actionId];
  if (!chord) return "";
  return formatChordLabel(chord, mac);
}
