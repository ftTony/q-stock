/** Stable action ids for the symbol workbench keymap. */
export type ShortcutActionId =
  | "search"
  | "help"
  | "openPlan"
  | "openTrade"
  | "openReview"
  | "openAi"
  | "toggleWatchlist"
  | "toggleRail"
  | "strategyPick"
  | "res1"
  | "res5"
  | "resT"
  | "resM"
  | "resD"
  | "resW"
  | "chartSettings"
  | "clearDrawings"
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
