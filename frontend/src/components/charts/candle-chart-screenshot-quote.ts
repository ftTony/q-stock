import type { ScreenshotQuoteInfo } from "@/components/charts/candle-chart-screenshot";
import {
  formatCompactAmount,
  formatDate,
  formatNumber,
  formatTime,
} from "@/lib/format-number";
import { displayName, localizedNameFromQuote } from "@/lib/market-names";
import type { AssetType, Quote } from "@/lib/types";

export type QuoteHeaderLabels = {
  sessionOpen: string;
  sessionClosed: string;
  open: string;
  high: string;
  low: string;
  prevClose: string;
  volume: string;
  turnover: string;
};

/** Build the pre-formatted quote block rendered into the exported PNG. */
export function buildScreenshotQuote(
  quote: Quote,
  symbol: string,
  assetType: AssetType,
  locale: string,
  labels: QuoteHeaderLabels,
  sessionOpen: boolean,
): ScreenshotQuoteInfo {
  const fmt = (v: number) =>
    formatNumber(v, { locale, maximumFractionDigits: 6 });
  const up = quote.change >= 0;
  const changeText = `${up ? "+" : ""}${fmt(quote.change)}`;
  const pctText = `${quote.percentChange >= 0 ? "+" : ""}${formatNumber(quote.percentChange, {
    locale,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
  // Quote timestamps from providers are seconds, not milliseconds.
  const time = quote.timestamp
    ? `${formatDate(quote.timestamp * 1000, { locale })} ${formatTime(quote.timestamp * 1000, { locale, assetType })}`
    : "";
  return {
    symbol,
    name: displayName(
      symbol,
      assetType,
      localizedNameFromQuote(quote, locale),
      locale,
    ),
    statusTime: [sessionOpen ? labels.sessionOpen : labels.sessionClosed, time]
      .filter(Boolean)
      .join(" "),
    price: fmt(quote.price),
    change: changeText,
    percentChange: pctText,
    trend: up ? "up" : "down",
    stats: [
      { label: labels.high, value: fmt(quote.high) },
      { label: labels.open, value: fmt(quote.open) },
      {
        label: labels.volume,
        value: formatCompactAmount(quote.volume, { locale, empty: "-" }),
      },
      { label: labels.low, value: fmt(quote.low) },
      { label: labels.prevClose, value: fmt(quote.previousClose) },
      {
        label: labels.turnover,
        value: formatCompactAmount(quote.turnover, { locale, empty: "-" }),
      },
    ],
  };
}
