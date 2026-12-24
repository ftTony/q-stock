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
  openScreener?: () => void;
  toggleWatchlist?: () => void;
  toggleRail?: () => void;
  strategyPick?: () => void;
  /** Quote-bar main tabs (side layout). Return false when unavailable. */
  setPanelTab?: (
    tab: "chart" | "derivatives" | "fundamentals",
  ) => boolean | void;
  /**
   * Stack bottom strip by visible index (0-based).
   * When set, Shift+1…9 prefer this over setPanelTab.
   */
  setStackBottomTabAt?: (index: number) => boolean | void;
  /** Stack layout: toggle bottom panel collapsed. */
  toggleStackBottom?: () => void;
  /** Open/close custom indicator script editor (side strip or stack tab). */
  toggleScriptEditor?: () => void;
  /** Desktop: toggle side ↔ stack layout. */
  toggleLayoutMode?: () => void;
  /** Desktop: previous / next recent symbol tab. Return false when unavailable. */
  recentPrev?: () => boolean | void;
  recentNext?: () => boolean | void;
  setResolution?: (r: CandleResolution) => void;
  chartSettings?: () => void;
  clearDrawings?: () => void;
  toggleDrawingTools?: () => void;
  toggleIndicatorLibrary?: () => void;
  toggleFullscreen?: () => void;
  screenshot?: () => void;
  alert?: () => void;
  /** Optional analytics. */
  onUsed?: (actionId: ShortcutActionId, customized: boolean) => void;
};

const STACK_TAB_INDEX: Partial<Record<ShortcutActionId, number>> = {
  tabChart: 0,
  tabDerivatives: 1,
  tabFundamentals: 2,
  tabStack4: 3,
  tabStack5: 4,
  tabStack6: 5,
  tabStack7: 6,
  tabStack8: 7,
  tabStack9: 8,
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
    case "openScreener":
      h.openScreener?.();
      return Boolean(h.openScreener);
    case "toggleWatchlist":
      h.toggleWatchlist?.();
      return Boolean(h.toggleWatchlist);
    case "toggleRail":
      h.toggleRail?.();
      return Boolean(h.toggleRail);
    case "strategyPick":
      h.strategyPick?.();
      return Boolean(h.strategyPick);
    case "tabChart":
    case "tabDerivatives":
    case "tabFundamentals":
    case "tabStack4":
    case "tabStack5":
    case "tabStack6":
    case "tabStack7":
    case "tabStack8":
    case "tabStack9": {
      const idx = STACK_TAB_INDEX[actionId];
      if (idx != null && h.setStackBottomTabAt) {
        return h.setStackBottomTabAt(idx) !== false;
      }
      if (
        actionId === "tabChart" ||
        actionId === "tabDerivatives" ||
        actionId === "tabFundamentals"
      ) {
        if (!h.setPanelTab) return false;
        const tab =
          actionId === "tabChart"
            ? "chart"
            : actionId === "tabDerivatives"
              ? "derivatives"
              : "fundamentals";
        return h.setPanelTab(tab) !== false;
      }
      return false;
    }
    case "toggleStackBottom":
      h.toggleStackBottom?.();
      return Boolean(h.toggleStackBottom);
    case "toggleScriptEditor":
      h.toggleScriptEditor?.();
      return Boolean(h.toggleScriptEditor);
    case "toggleLayoutMode":
      h.toggleLayoutMode?.();
      return Boolean(h.toggleLayoutMode);
    case "recentPrev": {
      if (!h.recentPrev) return false;
      return h.recentPrev() !== false;
    }
    case "recentNext": {
      if (!h.recentNext) return false;
      return h.recentNext() !== false;
    }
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
    case "toggleDrawingTools":
      h.toggleDrawingTools?.();
      return Boolean(h.toggleDrawingTools);
    case "toggleIndicatorLibrary":
      h.toggleIndicatorLibrary?.();
      return Boolean(h.toggleIndicatorLibrary);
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

      // Modals: help + indicator library (toggle close); Esc handled by dialogs.
      if (isModalKeyboardContext(e.target)) {
        const map = readEffectiveKeymap();
        const action = actionForChord(map, chord);
        if (action !== "help" && action !== "toggleIndicatorLibrary") return;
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
