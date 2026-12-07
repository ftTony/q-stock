import { MARKET_TIME_ZONES } from "@/lib/format-number";
import type { AssetType } from "@/lib/types";

/**
 * Shared quote/chart wall-clock preference (footer toggle + K-line axis).
 * `eastern` keeps the legacy localStorage value: “prefer market/venue time”
 * (footer shows US Eastern as the global market reference; charts use the
 * symbol’s exchange zone).
 */
export type QuoteDisplayClockMode = "eastern" | "local";

export const QUOTE_DISPLAY_CLOCK_KEY = "qstock.statusClockMode.v1";
export const QUOTE_DISPLAY_CLOCK_EVENT = "qstock:quote-display-clock";

export function readQuoteDisplayClockMode(): QuoteDisplayClockMode {
  if (typeof window === "undefined") return "eastern";
  try {
    return window.localStorage.getItem(QUOTE_DISPLAY_CLOCK_KEY) === "local"
      ? "local"
      : "eastern";
  } catch {
    return "eastern";
  }
}

export function writeQuoteDisplayClockMode(mode: QuoteDisplayClockMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(QUOTE_DISPLAY_CLOCK_KEY, mode);
  } catch {
    /* ignore quota / private mode */
  }
  window.dispatchEvent(
    new CustomEvent(QUOTE_DISPLAY_CLOCK_EVENT, { detail: mode }),
  );
}

export function toggleQuoteDisplayClockMode(
  prev: QuoteDisplayClockMode,
): QuoteDisplayClockMode {
  const next: QuoteDisplayClockMode = prev === "eastern" ? "local" : "eastern";
  writeQuoteDisplayClockMode(next);
  return next;
}

/** Browser IANA zone; falls back to UTC if unresolved. */
export function browserTimeZone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
    );
  } catch {
    return "UTC";
  }
}

/**
 * Axis / tooltip zone for a symbol chart.
 * Venue mode → exchange zone; local mode → browser zone.
 */
export function resolveChartTimeZone(
  assetType: AssetType,
  mode: QuoteDisplayClockMode,
): string {
  if (mode === "local") return browserTimeZone();
  return MARKET_TIME_ZONES[assetType];
}
