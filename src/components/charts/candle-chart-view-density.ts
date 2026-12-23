/**
 * Default / floor candle spacing — fewer on-screen bars → cheaper full paints.
 */

/** Default bar width after init and viewport reset (px). */
export const DEFAULT_BAR_SPACE = 10;

/** Zoom-out floor — denser than this piles too many candles on screen. */
export const MIN_BAR_SPACE = 6;

/** Zoom-in ceiling (wide candles). */
export const MAX_BAR_SPACE = 50;

export type ChartBarSpaceLimit = { min: number; max: number };

export const CHART_BAR_SPACE_LIMIT: ChartBarSpaceLimit = {
  min: MIN_BAR_SPACE,
  max: MAX_BAR_SPACE,
};

/**
 * Merge klinecharts `layout` with barSpaceLimit. Always apply limit even when
 * there is no fill-parent yAxis gap config.
 */
export function chartLayoutWithBarSpaceLimit<
  T extends Record<string, unknown> | undefined,
>(base?: T): (T extends undefined ? Record<string, unknown> : T) & {
  barSpaceLimit: ChartBarSpaceLimit;
} {
  return {
    ...(base ?? ({} as T)),
    barSpaceLimit: { ...CHART_BAR_SPACE_LIMIT },
  } as (T extends undefined ? Record<string, unknown> : T) & {
    barSpaceLimit: ChartBarSpaceLimit;
  };
}
