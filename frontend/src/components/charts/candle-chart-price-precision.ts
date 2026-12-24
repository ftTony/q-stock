import type { OhlcvBar } from "@/lib/types";

/**
 * Y-axis / last-price badge precision: 2 decimals for normal prices (≥ 1),
 * 6 for sub-1 instruments (low-price crypto) so ticks don't collapse to 0.00.
 */
export function resolvePricePrecision(bars: OhlcvBar[]): number {
  for (let i = bars.length - 1; i >= 0; i--) {
    const close = Number(bars[i]?.close);
    if (Number.isFinite(close) && close > 0) {
      return close >= 1 ? 2 : 6;
    }
  }
  return 2;
}
