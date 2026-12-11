export type UserIndicatorLang = "ts" | "py";
export type UserIndicatorPane = "candle" | "separate";

export type UserChartIndicatorScript = {
  id: string;
  name: string;
  shortLabel: string;
  lang: UserIndicatorLang;
  pane: UserIndicatorPane;
  source: string;
  updatedAt: string;
  createdAt?: string;
  /** Local-only: pending cloud write. */
  dirty?: boolean;
};

export const USER_INDICATOR_ID_PREFIX = "user_";

export function isUserIndicatorFlagId(id: string): boolean {
  return id.startsWith(USER_INDICATOR_ID_PREFIX);
}

/** Engine name registered with klinecharts. */
export function userIndicatorEngineName(scriptId: string): string {
  const bare = scriptId.startsWith(USER_INDICATOR_ID_PREFIX)
    ? scriptId.slice(USER_INDICATOR_ID_PREFIX.length)
    : scriptId;
  return `USER_${bare}`;
}

/** Flag / catalog id from script id (cuid). */
export function userIndicatorFlagId(scriptId: string): string {
  if (scriptId.startsWith(USER_INDICATOR_ID_PREFIX)) return scriptId;
  return `${USER_INDICATOR_ID_PREFIX}${scriptId}`;
}

export function scriptIdFromFlagId(flagId: string): string {
  return flagId.startsWith(USER_INDICATOR_ID_PREFIX)
    ? flagId.slice(USER_INDICATOR_ID_PREFIX.length)
    : flagId;
}

export const DEFAULT_TS_TEMPLATE = `// 用固定 api 组合，不要自己手写循环。
// calc(bars, api) → 每根 K 线一个对象；api.lines 可对齐序列。
export const meta = {
  pane: "separate",
  figures: [{ key: "sma", title: "SMA: ", type: "line" }],
};

export function calc(bars, api) {
  const c = api.close(bars);
  return api.lines(bars, { sma: api.sma(c, 20) });
}
`;
