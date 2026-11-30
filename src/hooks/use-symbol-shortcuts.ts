"use client";

import { useEffect, useRef } from "react";
import { eventToChord } from "@/lib/shortcuts/chord";
import { RESOLUTION_BY_ACTION } from "@/lib/shortcuts/defaults";
import {
  isEditableKeyboardTarget,
  isModalKeyboardContext,
} from "@/lib/shortcuts/guard";
import { DEFAULT_SHORTCUT_KEYMAP } from "@/lib/shortcuts/defaults";
import {
  actionForChord,
  readEffectiveKeymap,
} from "@/lib/shortcuts/storage";
import type { ShortcutActionId } from "@/lib/shortcuts/types";
import type { CandleResolution } from "@/lib/types";

export type SymbolShortcutHandlers = {
  search?: () => void;
  help?: () => void;
  openPlan?: () => void;
  openTrade?: () => void;
  openReview?: () => void;
  openAi?: () => void;
  toggleWatchlist?: () => void;
  toggleRail?: () => void;
  strategyPick?: () => void;
  setResolution?: (r: CandleResolution) => void;
  chartSettings?: () => void;
  clearDrawings?: () => void;
  toggleFullscreen?: () => void;
  screenshot?: () => void;
  alert?: () => void;
  /** Optional analytics. */
  onUsed?: (actionId: ShortcutActionId, customized: boolean) => void;
};

function dispatch(
  actionId: ShortcutActionId,
  h: SymbolShortcutHandlers,
): boolean {
  switch (actionId) {
    case "search":
      h.search?.();
      return Boolean(h.search);
    case "help":
      h.help?.();
      return Boolean(h.help);
    case "openPlan":
      h.openPlan?.();
      return Boolean(h.openPlan);
    case "openTrade":
      h.openTrade?.();
      return Boolean(h.openTrade);
    case "openReview":
      h.openReview?.();
      return Boolean(h.openReview);
    case "openAi":
      h.openAi?.();
      return Boolean(h.openAi);
    case "toggleWatchlist":
      h.toggleWatchlist?.();
      return Boolean(h.toggleWatchlist);
    case "toggleRail":
      h.toggleRail?.();
      return Boolean(h.toggleRail);
    case "strategyPick":
      h.strategyPick?.();
      return Boolean(h.strategyPick);
    case "res1":
    case "res5":
    case "resT":
    case "resM":
    case "resD":
    case "resW": {
      const r = RESOLUTION_BY_ACTION[actionId];
      if (r && h.setResolution) {
        h.setResolution(r);
        return true;
      }
      return false;
    }
    case "chartSettings":
      h.chartSettings?.();
      return Boolean(h.chartSettings);
    case "clearDrawings":
      h.clearDrawings?.();
      return Boolean(h.clearDrawings);
    case "toggleFullscreen":
      h.toggleFullscreen?.();
      return Boolean(h.toggleFullscreen);
    case "screenshot":
      h.screenshot?.();
      return Boolean(h.screenshot);
    case "alert":
      h.alert?.();
      return Boolean(h.alert);
    default:
      return false;
  }
}

/**
 * Symbol-workbench keyboard shortcuts. Re-reads keymap from localStorage
 * each keydown so settings changes apply without remount.
 */
export function useSymbolShortcuts(
  enabled: boolean,
  handlers: SymbolShortcutHandlers,
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (isEditableKeyboardTarget(e.target)) return;

      const chord = eventToChord(e);
      if (!chord) return;

      // Modals: only allow help chord to be blocked; Esc handled by dialogs.
      if (isModalKeyboardContext(e.target)) {
        const map = readEffectiveKeymap();
        const action = actionForChord(map, chord);
        if (action !== "help") return;
      }

      const map = readEffectiveKeymap();
      const action = actionForChord(map, chord);
      if (!action) return;

      const ok = dispatch(action, handlersRef.current);
      if (!ok) return;
      e.preventDefault();
      e.stopPropagation();
      const customized = map[action] !== DEFAULT_SHORTCUT_KEYMAP[action];
      handlersRef.current.onUsed?.(action, customized);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
