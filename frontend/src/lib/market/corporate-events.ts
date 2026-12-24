/**
 * Corporate actions on the price timeline — splits, reverse splits and
 * ex-dividend/ex-rights dates, used to annotate the K-line chart.
 *
 * Sources:
 * - Futu rehab (primary when configured).
 * - US stocks: Finnhub `/stock/split` (often 403 on free tier).
 * - Fallback: derive from unadjusted vs forward-adjusted daily candles
 *   (paged — brokers cap ~400 bars per call, so a single request misses
 *   multi-year splits like NVDA 2024-06).
 */

import { getCached, setCached } from "@/lib/cache";
import { getDailyCandles } from "@/lib/market";
import { futuCorporateEvents } from "@/lib/market/providers/futu-corporate";
import type { AssetType, OhlcvBar, PriceAdjust } from "@/lib/types";

export type CorporateEventKind = "split" | "reverseSplit" | "exDividend";

export type CorporateEvent = {
  /** Ex-date, unix seconds (UTC midnight of the trading date). */
  time: number;
  kind: CorporateEventKind;
  /**
   * Price factor at the ex-date: 4 = 1拆4 (price ÷ 4), 0.2 = 5合1
   * (price × 5), 1.03 ≈ 除息幅度 3%.
   */
  factor: number;
  /** Human-readable detail from the source (e.g. "1股派息0.14USD"). */
  detail?: string;
};

/** Ratio drift below this is numeric noise, not an event. */
const RATIO_JUMP_EPSILON = 0.005;

/** Bound the derivation window — annotations beyond it are off-screen anyway. */
const DERIVE_WINDOW_DAYS = 5 * 365;

/** Calendar span per candle page — stay under typical ~400-bar broker caps. */
const CANDLE_PAGE_DAYS = 300;

const DAY = 86400;

function utcDayStartSec(ms: number): number {
  const d = new Date(ms);
  return Math.floor(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000,
  );
}

/**
 * Page daily candles backward so multi-year splits are visible even when the
 * upstream caps each response at ~400 bars.
 */
export async function pagedDailyCandles(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  adjust: Extract<PriceAdjust, "none" | "forward">,
): Promise<OhlcvBar[]> {
  const byTime = new Map<number, OhlcvBar>();
  let cursorTo = to;
  for (let i = 0; i < 24 && cursorTo > from; i++) {
    const cursorFrom = Math.max(from, cursorTo - CANDLE_PAGE_DAYS * DAY);
    const bars = await getDailyCandles(symbol, assetType, cursorFrom, cursorTo, {
      adjust,
    });
    if (!bars.length) break;
    let earliest = Number.POSITIVE_INFINITY;
    for (const b of bars) {
      byTime.set(b.time, b);
      if (b.time < earliest) earliest = b.time;
    }
    if (!(earliest < cursorTo)) break;
    cursorTo = earliest - DAY;
    if (earliest <= from) break;
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

async function finnhubSplits(
  symbol: string,
  from: number,
  to: number,
): Promise<CorporateEvent[]> {
  const token = process.env.FINNHUB_API_KEY?.trim();
  if (!token) return [];
  const fmt = (sec: number) =>
    new Date(sec * 1000).toISOString().slice(0, 10);
  const url =
    `https://finnhub.io/api/v1/stock/split?token=${encodeURIComponent(token)}` +
    `&symbol=${encodeURIComponent(symbol)}&from=${fmt(from)}&to=${fmt(to)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      splits?: Array<{ date?: string; fromNum?: number; toNum?: number }>;
    };
    const out: CorporateEvent[] = [];
    for (const s of data.splits ?? []) {
      if (!s.date) continue;
      const t = Date.parse(`${s.date}T00:00:00Z`) / 1000;
      const fromN = Number(s.fromNum);
      const toN = Number(s.toNum);
      if (!Number.isFinite(t) || !(fromN > 0) || !(toN > 0)) continue;
      const factor = fromN / toN;
      out.push({
        time: t,
        kind: factor >= 1 ? "split" : "reverseSplit",
        factor,
      });
    }
    return out.sort((a, b) => a.time - b.time);
  } catch {
    return [];
  }
}

/**
 * Derive corporate events from the adjustment ratio
 * r(t) = unadj close / fwd close. r is piecewise constant and drops by the
 * ex-date factor F: split factor F > 1 (1拆N), F < 1 (N合1), F ≈ 1+div%.
 */
async function deriveEquityEvents(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
): Promise<CorporateEvent[]> {
  const windowFrom = Math.max(1, Math.min(from, to - DERIVE_WINDOW_DAYS * DAY));
  const [raw, adj] = await Promise.all([
    pagedDailyCandles(symbol, assetType, windowFrom, to, "none"),
    pagedDailyCandles(symbol, assetType, windowFrom, to, "forward"),
  ]);
  if (!raw.length || !adj.length) return [];

  const adjByTime = new Map<number, number>();
  for (const b of adj) adjByTime.set(b.time, Number(b.close));

  const ratioAt: Array<{ time: number; ratio: number }> = [];
  for (const b of raw) {
    const c = adjByTime.get(b.time);
    const close = Number(b.close);
    if (c == null || !(c > 0) || !(close > 0)) continue;
    ratioAt.push({ time: b.time, ratio: close / c });
  }

  const events: CorporateEvent[] = [];
  for (let i = 1; i < ratioAt.length; i++) {
    const prev = ratioAt[i - 1];
    const cur = ratioAt[i];
    if (!(prev.ratio > 0) || !(cur.ratio > 0)) continue;
    // Forward adjust divides older prices, so r shrinks by F at the ex-date.
    const factor = prev.ratio / cur.ratio;
    if (Math.abs(factor - 1) < RATIO_JUMP_EPSILON) continue;
    if (!Number.isFinite(factor) || factor <= 0) continue;
    events.push({
      time: utcDayStartSec(cur.time * 1000),
      kind:
        factor > 1.5 ? "split" : factor < 1 / 1.5 ? "reverseSplit" : "exDividend",
      factor,
    });
  }
  return events;
}

export async function getCorporateEvents(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  locale = "en",
): Promise<CorporateEvent[]> {
  if (assetType === "crypto") return [];
  // v4: locale in key — Futu returns SC/TC/EN rehab copy.
  const loc = locale.toLowerCase().slice(0, 5);
  const key = `corp-events:v4:${assetType}:${symbol}:${loc}`;
  const hit = await getCached<CorporateEvent[]>(key);
  if (hit !== null) return hit;

  const futu = await futuCorporateEvents(symbol, assetType, from, to, locale);
  let events = futu;
  if (!events.length && assetType === "stock") {
    events = await finnhubSplits(symbol, from, to);
  }
  if (!events.length) {
    events = await deriveEquityEvents(symbol, assetType, from, to);
  }

  // Empty: short TTL (Futu 401 / Finnhub 403 recover without a 6h poison).
  // Hit: keep the long TTL — splits are rare.
  await setCached(key, events, events.length ? 6 * 3600_000 : 5 * 60_000);
  return events;
}
