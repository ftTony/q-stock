/**
 * Live quote tick → newest bar update for the klinecharts dataLoader.
 *
 * REST candles stay the source of truth for history. Ticks only mutate the
 * newest bar through `dataLoader.subscribeBar`, so high-frequency prices never
 * re-render the React chart tree. This is what makes US pre/post bars move —
 * the REST query alone leaves the last bar frozen between polls.
 */
import type { KLineData } from "klinecharts";
import { getUsMarketPhase } from "@/lib/market/session";
import type { AssetType, CandleResolution, Quote } from "@/lib/types";

export type LiveBarSource = {
  resolution: CandleResolution;
  assetType: AssetType;
  /** US intraday chart with pre/post bars included. */
  includeExtendedHours: boolean;
};

export type LastBar = Pick<
  KLineData,
  "timestamp" | "open" | "high" | "low" | "close" | "volume"
>;

export type LiveBarUpdate = {
  /** Feed to the klinecharts `subscribeBar` callback. */
  bar: KLineData;
  /** Carry into the next tick's volume delta calculation. */
  nextVolume: number | null;
};

export function intervalSeconds(resolution: CandleResolution): number {
  if (resolution === "T" || resolution === "1") return 60;
  if (resolution === "5") return 300;
  // Daily and above: REST cadence is enough, tick noise would rewrite the
  // session bar on every print.
  return 0;
}

/**
 * Gaps larger than this are session breaks (weekend / overnight), not a few
 * missed minutes. Live ticks must not invent a new bar across them — that
 * paints a Fri→Mon cliff on a categorical x-axis. Wait for REST history.
 */
export const LIVE_BAR_SESSION_GAP_MS = 2 * 60 * 60 * 1000;

/**
 * True when the live tick bucket is more than one interval ahead of the last
 * REST/canvas bar. Ticks alone cannot invent the skipped minutes — caller
 * should refetch `/api/candles` history to fill the gap.
 */
export function liveBarHistoryGap(
  lastBar: LastBar | null,
  quoteTimestampSec: number,
  resolution: CandleResolution,
): boolean {
  const span = intervalSeconds(resolution);
  if (!span) return false;
  const bucketMs = Math.floor(quoteTimestampSec / span) * span * 1000;
  if (!lastBar || !(lastBar.timestamp > 0)) {
    // Empty series: still need a history pull so we are not tick-only.
    return true;
  }
  return bucketMs - lastBar.timestamp > span * 1000;
}

/** True when the tick sits across a weekend / multi-hour session break. */
export function liveBarSessionBreak(
  lastBar: LastBar | null,
  quoteTimestampSec: number,
  resolution: CandleResolution,
): boolean {
  const span = intervalSeconds(resolution);
  if (!span || !lastBar || !(lastBar.timestamp > 0)) return false;
  const bucketMs = Math.floor(quoteTimestampSec / span) * span * 1000;
  return bucketMs - lastBar.timestamp > LIVE_BAR_SESSION_GAP_MS;
}

/**
 * A regular-only US chart must not draw pre/post prints into its last bar.
 * HK/CN use their own clocks and are always allowed through.
 */
export function tickSessionVisible(
  quoteTsSec: number,
  assetType: AssetType,
  includeExtendedHours: boolean,
): boolean {
  if (assetType !== "stock" || includeExtendedHours) return true;
  return getUsMarketPhase(new Date(quoteTsSec * 1000)) === "regular";
}

/**
 * Convert one quote into a single-bar update.
 *
 * `lastVolume` is the cumulative volume seen on the previous tick. Broker
 * quotes carry session cumulative volume while a candle carries per-bar
 * volume, so only the positive delta is applied (first tick establishes the
 * baseline and does not inflate volume).
 *
 * Returns null when the tick is stale, outside the visible session, or the
 * resolution is too coarse for tick updates.
 */
export function quoteToLiveBar(
  quote: Quote,
  source: LiveBarSource,
  lastBar: LastBar | null,
  lastVolume: number | null,
): LiveBarUpdate | null {
  const price = Number(quote.price);
  if (!Number.isFinite(price) || price <= 0) return null;

  const span = intervalSeconds(source.resolution);
  if (!span) return null;

  const tsSec =
    Number.isFinite(quote.timestamp) && quote.timestamp > 0
      ? quote.timestamp
      : Date.now() / 1000;
  if (!tickSessionVisible(tsSec, source.assetType, source.includeExtendedHours)) {
    return null;
  }

  const bucketMs = Math.floor(tsSec / span) * span * 1000;
  if (lastBar && bucketMs < lastBar.timestamp) return null;
  // Do not invent the first bar after a weekend/overnight hole — REST must
  // fill history first; otherwise the chart draws a cliff next to Friday.
  if (
    lastBar &&
    bucketMs > lastBar.timestamp &&
    bucketMs - lastBar.timestamp > LIVE_BAR_SESSION_GAP_MS
  ) {
    return null;
  }

  const vol = Number(quote.volume ?? 0);
  const hasVol = Number.isFinite(vol) && vol > 0;
  const delta =
    hasVol && lastVolume != null ? Math.max(0, vol - lastVolume) : 0;
  const nextVolume = hasVol ? vol : lastVolume;

  if (!lastBar || bucketMs > lastBar.timestamp) {
    return {
      bar: {
        timestamp: bucketMs,
        open: price,
        high: price,
        low: price,
        close: price,
        volume: delta,
      },
      nextVolume,
    };
  }

  return {
    bar: {
      timestamp: lastBar.timestamp,
      open: lastBar.open,
      high: Math.max(Number(lastBar.high) || price, price),
      low: Math.min(Number(lastBar.low) || price, price),
      close: price,
      volume: Math.max(0, Number(lastBar.volume) || 0) + delta,
    },
    nextVolume,
  };
}
