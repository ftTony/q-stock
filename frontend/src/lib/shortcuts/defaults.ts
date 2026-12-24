import type {
  ShortcutActionId,
  ShortcutActionMeta,
  ShortcutKeymap,
} from "@/lib/shortcuts/types";
import type { CandleResolution } from "@/lib/types";

export const SHORTCUT_ACTIONS: ShortcutActionMeta[] = [
  { id: "search", group: "nav", labelKey: "actionSearch" },
  { id: "help", group: "nav", labelKey: "actionHelp" },
  { id: "openPlan", group: "nav", labelKey: "actionOpenPlan" },
  { id: "openTrade", group: "nav", labelKey: "actionOpenTrade" },
  { id: "openReview", group: "nav", labelKey: "actionOpenReview" },
  { id: "openAi", group: "nav", labelKey: "actionOpenAi" },
  { id: "openScreener", group: "nav", labelKey: "actionOpenScreener" },
  { id: "toggleWatchlist", group: "nav", labelKey: "actionToggleWatchlist" },
  { id: "toggleRail", group: "nav", labelKey: "actionToggleRail" },
  { id: "strategyPick", group: "nav", labelKey: "actionStrategyPick" },
  { id: "tabChart", group: "nav", labelKey: "actionTabChart" },
  { id: "tabDerivatives", group: "nav", labelKey: "actionTabDerivatives" },
  { id: "tabFundamentals", group: "nav", labelKey: "actionTabFundamentals" },
  { id: "tabStack4", group: "nav", labelKey: "actionTabStack4" },
  { id: "tabStack5", group: "nav", labelKey: "actionTabStack5" },
  { id: "tabStack6", group: "nav", labelKey: "actionTabStack6" },
  { id: "tabStack7", group: "nav", labelKey: "actionTabStack7" },
  { id: "tabStack8", group: "nav", labelKey: "actionTabStack8" },
  { id: "tabStack9", group: "nav", labelKey: "actionTabStack9" },
  { id: "toggleStackBottom", group: "nav", labelKey: "actionToggleStackBottom" },
  {
    id: "toggleScriptEditor",
    group: "nav",
    labelKey: "actionToggleScriptEditor",
  },
  {
    id: "toggleLayoutMode",
    group: "nav",
    labelKey: "actionToggleLayoutMode",
  },
  { id: "recentPrev", group: "nav", labelKey: "actionRecentPrev" },
  { id: "recentNext", group: "nav", labelKey: "actionRecentNext" },
  { id: "res1", group: "chart", labelKey: "actionRes1" },
  { id: "res5", group: "chart", labelKey: "actionRes5" },
  { id: "resT", group: "chart", labelKey: "actionResT" },
  { id: "resM", group: "chart", labelKey: "actionResM" },
  { id: "resD", group: "chart", labelKey: "actionResD" },
  { id: "resW", group: "chart", labelKey: "actionResW" },
  { id: "chartSettings", group: "chart", labelKey: "actionChartSettings" },
  { id: "clearDrawings", group: "chart", labelKey: "actionClearDrawings" },
  {
    id: "toggleDrawingTools",
    group: "chart",
    labelKey: "actionToggleDrawingTools",
  },
  {
    id: "toggleIndicatorLibrary",
    group: "chart",
    labelKey: "actionToggleIndicatorLibrary",
  },
  { id: "toggleFullscreen", group: "chart", labelKey: "actionFullscreen" },
  { id: "screenshot", group: "chart", labelKey: "actionScreenshot" },
  { id: "alert", group: "discipline", labelKey: "actionAlert" },
];

export const DEFAULT_SHORTCUT_KEYMAP: ShortcutKeymap = {
  search: "mod+k",
  help: "shift+/",
  openPlan: "p",
  openTrade: "o",
  openReview: "r",
  openAi: "i",
  /** Filter/screener dock; bare `f` is chart fullscreen. */
  openScreener: "shift+f",
  toggleWatchlist: "w",
  toggleRail: "backslash",
  strategyPick: "t",
  tabChart: "shift+1",
  tabDerivatives: "shift+2",
  tabFundamentals: "shift+3",
  tabStack4: "shift+4",
  tabStack5: "shift+5",
  tabStack6: "shift+6",
  tabStack7: "shift+7",
  tabStack8: "shift+8",
  tabStack9: "shift+9",
  toggleStackBottom: "shift+b",
  /** Open/close custom indicator script panel (side strip or stack「脚本」). */
  toggleScriptEditor: "shift+e",
  /** Toggle side ↔ stack workbench chrome. */
  toggleLayoutMode: "shift+l",
  /** Cycle recent symbol tabs (desktop strip). */
  recentPrev: "alt+[",
  recentNext: "alt+]",
  res1: "1",
  res5: "2",
  resT: "3",
  resM: "4",
  resD: "d",
  /** Bare `w` is watchlist; weekly uses Shift+W. */
  resW: "shift+w",
  chartSettings: "s",
  clearDrawings: "mod+backspace",
  /** Bare `d` is daily period; drawing strip uses Shift+D. */
  toggleDrawingTools: "shift+d",
  /** Bare `i` opens AI; indicator library uses Shift+I. */
  toggleIndicatorLibrary: "shift+i",
  toggleFullscreen: "f",
  screenshot: "mod+shift+s",
  alert: "a",
};

export const RESOLUTION_BY_ACTION: Partial<
  Record<ShortcutActionId, CandleResolution>
> = {
  res1: "1",
  res5: "5",
  resT: "T",
  resM: "M",
  resD: "D",
  resW: "W",
};

export function cloneDefaultKeymap(): ShortcutKeymap {
  return { ...DEFAULT_SHORTCUT_KEYMAP };
}
