/**
 * Symbol workbench i18n: shell vs deferred (LazyMergeMessages) namespaces.
 * check-i18n-scope treats LAZY as declared for /symbol/* when the page imports this module.
 */

/** First-paint / default rail & quote chrome. */
export const SYMBOL_PAGE_CORE_NAMESPACES = [
  "comments",
  "company",
  "earnings",
  "researchCard",
  "seo",
  "shortcuts",
  "strategies",
  "symbol",
  "symbolEmotion",
  "symbolLayout",
  "symbolRail",
  "symbolShare",
  "trading",
  "watchlist",
] as const;

/** Loaded when AI dock / AI tab mounts. */
export const SYMBOL_PAGE_AI_NAMESPACES = [
  "ai",
  "aiChart",
  "aiChat",
  "aiScenario",
] as const;

/** Loaded when trade ticket / desk mounts (trading stays in CORE for quote CTA). */
export const SYMBOL_PAGE_TRADE_EXTRA_NAMESPACES = [
  "orderRisk",
  "paperRiskBar",
] as const;

export const SYMBOL_PAGE_LAZY_NAMESPACES = [
  ...SYMBOL_PAGE_AI_NAMESPACES,
  ...SYMBOL_PAGE_TRADE_EXTRA_NAMESPACES,
] as const;
