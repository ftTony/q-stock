/** Stable action ids for the symbol workbench keymap. */
export type ShortcutActionId =
  | "search"
  | "help"
  | "openPlan"
  | "openTrade"
  | "openReview"
  | "openAi"
  | "openScreener"
  | "toggleWatchlist"
  | "toggleRail"
  | "strategyPick"
  | "tabChart"
  | "tabDerivatives"
  | "tabFundamentals"
  | "tabStack4"
  | "tabStack5"
  | "tabStack6"
  | "tabStack7"
  | "tabStack8"
  | "tabStack9"
  | "toggleStackBottom"
  | "toggleScriptEditor"
  | "toggleLayoutMode"
  | "recentPrev"
  | "recentNext"
  | "res1"
  | "res5"
  | "resT"
  | "resM"
  | "resD"
  | "resW"
  | "chartSettings"
  | "clearDrawings"
  | "toggleDrawingTools"
  | "toggleIndicatorLibrary"
  | "toggleFullscreen"
  | "screenshot"
  | "alert";

export type ShortcutGroupId = "nav" | "chart" | "discipline";

/** Normalized chord, e.g. `mod+k`, `shift+/`, `backslash`, `1`. */
export type ShortcutChord = string;

export type ShortcutBinding = {
  actionId: ShortcutActionId;
  chord: ShortcutChord;
};

export type ShortcutKeymap = Record<ShortcutActionId, ShortcutChord>;

export type ShortcutActionMeta = {
  id: ShortcutActionId;
  group: ShortcutGroupId;
  /** i18n key under `shortcuts.*` */
  labelKey: string;
};
