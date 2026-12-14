/**
 * Symbol workbench i18n: shell vs deferred (LazyMergeMessages) namespaces.
 * check-i18n-scope treats LAZY as declared for /symbol/* when the page imports this module.
 */

/**
 * First-paint / default rail & quote chrome.
 *
 * Trade extras (~11KB) stay here on purpose: LazyMerge used to fetch the full
 * locale JSON (~150KB) then mount TradePanel — a waterfall that made「交易」feel
 * stuck. Shipping the small namespaces with the page is cheaper than that.
 */
export const SYMBOL_PAGE_CORE_NAMESPACES = [
  "comments",
  "company",
  "earnings",
  "researchCard",
  "symbol",
  "symbolEmotion",
  "symbolLayout",
  "symbolRail",
  "symbolShare",
  "trading",
  "watchlist",
  /** Ticket / desk (avoid LazyMerge full-JSON on open). */
  "orderRisk",
  "paperRiskBar",
  "tradePassword",
  "strategies",
] as const;

/** Loaded when AI dock / AI tab mounts. */
export const SYMBOL_PAGE_AI_NAMESPACES = [
  "ai",
  "aiChart",
  "aiChat",
  "aiScenario",
] as const;

/** Trade-ticket namespaces (also listed in CORE). Used by check:i18n / docs. */
export const SYMBOL_PAGE_TRADE_EXTRA_NAMESPACES = [
  "orderRisk",
  "paperRiskBar",
  "tradePassword",
  "strategies",
] as const;

/** Plan rail, SEO about drawer, shortcuts help / layout settings. */
export const SYMBOL_PAGE_PANEL_NAMESPACES = [
  "strategies",
  "seo",
  "shortcuts",
] as const;

/** SEO about drawer (+ shortcut chips inside). */
export const SYMBOL_PAGE_SEO_NAMESPACES = ["seo", "shortcuts"] as const;

/** Shortcuts help + layout settings shortcuts tab. */
export const SYMBOL_PAGE_SHORTCUTS_NAMESPACES = ["shortcuts"] as const;

/** Tutorial 「Try it」 spotlight reuses the pathGuide button labels. */
export const SYMBOL_PAGE_TUTORIAL_GUIDE_NAMESPACES = ["pathGuide"] as const;

export const SYMBOL_PAGE_LAZY_NAMESPACES = [
  ...SYMBOL_PAGE_AI_NAMESPACES,
  ...SYMBOL_PAGE_PANEL_NAMESPACES,
  ...SYMBOL_PAGE_TUTORIAL_GUIDE_NAMESPACES,
] as const;
