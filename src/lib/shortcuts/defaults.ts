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
  { id: "toggleWatchlist", group: "nav", labelKey: "actionToggleWatchlist" },
  { id: "toggleRail", group: "nav", labelKey: "actionToggleRail" },
  { id: "strategyPick", group: "nav", labelKey: "actionStrategyPick" },
  { id: "res1", group: "chart", labelKey: "actionRes1" },
  { id: "res5", group: "chart", labelKey: "actionRes5" },
  { id: "resT", group: "chart", labelKey: "actionResT" },
  { id: "resM", group: "chart", labelKey: "actionResM" },
  { id: "resD", group: "chart", labelKey: "actionResD" },
  { id: "resW", group: "chart", labelKey: "actionResW" },
  { id: "chartSettings", group: "chart", labelKey: "actionChartSettings" },
  { id: "clearDrawings", group: "chart", labelKey: "actionClearDrawings" },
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
  toggleWatchlist: "w",
  toggleRail: "backslash",
  strategyPick: "t",
  res1: "1",
  res5: "2",
  resT: "3",
  resM: "4",
  resD: "d",
  /** Bare `w` is watchlist; weekly uses Shift+W. */
  resW: "shift+w",
  chartSettings: "s",
  clearDrawings: "mod+backspace",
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
