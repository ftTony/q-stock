/**
 * Corporate actions on the price timeline — splits, reverse splits and
 * ex-dividend/ex-rights dates, used to annotate the K-line chart.
 *
 * Sources:
 * - US stocks: Finnhub `/stock/split` (free tier).
 * - CN/HK equities: derived by diffing unadjusted vs forward-adjusted daily
 *   candles (Futu / Longbridge) — the adjustment ratio is piecewise constant
 *   and jumps exactly at each ex-rights/ex-dividend date.
 */

import { cachedFetch } from "@/lib/cache";
import { getDailyCandles } from "@/lib/market";
import { futuCorporateEvents } from "@/lib/market/providers/futu-corporate";
import type { AssetType } from "@/lib/types";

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
const DERIVE_WINDOW_DAYS = 3 * 365;

function utcDayStartSec(ms: number): number {
  const d = new Date(ms);
  return Math.floor(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000,
  );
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
 * Derive CN/HK corporate events from the adjustment ratio
 * r(t) = unadj close / fwd close. r is piecewise constant and drops by the
 * ex-date factor F: split factor F > 1 (1拆N), F < 1 (N合1), F ≈ 1+div%.
 */
async function deriveEquityEvents(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
): Promise<CorporateEvent[]> {
  const windowFrom = Math.max(1, to - DERIVE_WINDOW_DAYS);
  const [raw, adj] = await Promise.all([
    getDailyCandles(symbol, assetType, windowFrom, to, { adjust: "none" }),
    getDailyCandles(symbol, assetType, windowFrom, to, { adjust: "forward" }),
  ]);
  if (!raw.length || !adj.length) return [];

  const adjByTime = new Map<number, number>();
  for (const b of adj) adjByTime.set(b.time, Number(b.close));
  const rawByTime = new Map<number, number>();
  for (const b of raw) rawByTime.set(b.time, Number(b.close));

  // Walk raw candles in order; require the adjusted twin so both series agree.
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
  void from;
  return events;
}

export async function getCorporateEvents(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
): Promise<CorporateEvent[]> {
  if (assetType === "crypto") return [];
  const key = `corp-events:v2:${assetType}:${symbol}`;
  return cachedFetch(key, 6 * 3600_000, async () => {
    // Futu is the primary source: full-history splits + dividends with the
    // exact payout description (matches Futu's own chart tooltip). Covers
    // US/HK/CN equities; falls back when unconfigured or empty.
    const futu = await futuCorporateEvents(symbol, assetType, from, to);
    if (futu.length) return futu;

    if (assetType === "stock") {
      const splits = await finnhubSplits(symbol, from, to);
      if (splits.length) return splits;
    }
    return deriveEquityEvents(symbol, assetType, from, to);
  });
}
