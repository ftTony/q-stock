import { cachedFetch } from "@/lib/cache";
import {
  futuRequest,
  isFutuConfigured,
} from "@/lib/market/providers/futu-http";
import { futuSearchSymbols } from "@/lib/market/providers/futu-search";
import { applyActiveExtendedPrice } from "@/lib/market/providers/longbridge-quote-map";
import {
  filterUsRegularSessionBars,
  getUsMarketPhase,
} from "@/lib/market/session";
import { normalizeSymbol, toFutuSymbol } from "@/lib/market/symbols";
import type { MarketDataProvider, QuoteWithSource } from "@/lib/market/types";
import { MarketDataError } from "@/lib/market/types";
import type {
  AssetType,
  ExtendedSessionQuote,
  OhlcvBar,
  PriceAdjust,
  QuoteSession,
} from "@/lib/types";

/** History K-line: default/max num is 370 per docs. */
const KLINE_PAGE_SIZE = 370;
const KLINE_MAX_PAGES = 20;

type SnapshotRow = {
  code?: string;
  name?: string;
  sc_name?: string;
  tc_name?: string;
  last_price?: number;
  open_price?: number;
  high_price?: number;
  low_price?: number;
  prev_close_price?: number;
  update_time?: number;
  volume?: number;
  turnover?: number;
  bid_price?: number;
  ask_price?: number;
  bid_vol?: number;
  ask_vol?: number;
  /** US pre / after / overnight — 0 when session inactive. */
  pre_price?: number;
  pre_high_price?: number;
  pre_low_price?: number;
  pre_volume?: number;
  pre_change_val?: number;
  pre_change_rate?: number;
  after_price?: number;
  after_high_price?: number;
  after_low_price?: number;
  after_volume?: number;
  after_change_val?: number;
  after_change_rate?: number;
  overnight_price?: number;
  overnight_high_price?: number;
  overnight_low_price?: number;
  overnight_volume?: number;
  overnight_change_val?: number;
  overnight_change_rate?: number;
  equity_valid?: boolean;
  suspension?: boolean;
};

type KlineRow = {
  time_key?: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
};

function msToSec(ms?: number): number {
  if (!ms) return Math.floor(Date.now() / 1000);
  return ms > 1e12 ? Math.floor(ms / 1000) : Math.floor(ms);
}

function toDateYmd(unixSec: number): string {
  return new Date(unixSec * 1000).toISOString().slice(0, 10);
}

/** Calendar-day arithmetic on `YYYY-MM-DD` (UTC), used for Futu `end` bounds. */
function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Futu minute/second ktypes: `end` is exclusive at that day's 00:00. */
function isMinuteOrSecondKtype(ktype: number): boolean {
  return ktype === 1 || ktype === 6;
}

function futuNameFields(snap: SnapshotRow): {
  name?: string;
  nameZh?: string;
  nameEn?: string;
} {
  const sc = (snap.sc_name || "").trim();
  const en = (snap.name || "").trim();
  const tc = (snap.tc_name || "").trim();
  const nameZh = sc || tc || undefined;
  const nameEn = en || undefined;
  const name = en || sc || tc || undefined;
  return {
    ...(name ? { name } : {}),
    ...(nameZh ? { nameZh } : {}),
    ...(nameEn ? { nameEn } : {}),
  };
}

function mapFutuSessionQuote(
  price: number | undefined,
  changeVal: number | undefined,
  changeRate: number | undefined,
  high?: number,
  low?: number,
  volume?: number,
): ExtendedSessionQuote | undefined {
  const p = Number(price ?? 0);
  if (!(p > 0)) return undefined;
  return {
    price: p,
    change: Number(changeVal ?? 0),
    percentChange: Number(changeRate ?? 0),
    ...(Number(high) > 0 ? { high: Number(high) } : {}),
    ...(Number(low) > 0 ? { low: Number(low) } : {}),
    ...(Number(volume) > 0 ? { volume: Number(volume) } : {}),
  };
}

function mapFutuSnapshot(
  snap: SnapshotRow,
  normalized: string,
  assetType: AssetType,
): QuoteWithSource {
  const price = Number(snap.last_price);
  const prev = Number(snap.prev_close_price ?? 0);
  const change = price - prev;
  const volume = Number(snap.volume ?? 0);
  const turnover = Number(snap.turnover ?? 0);
  const bid = Number(snap.bid_price ?? 0);
  const ask = Number(snap.ask_price ?? 0);
  const bidSize = Number(snap.bid_vol ?? 0);
  const askSize = Number(snap.ask_vol ?? 0);
  const nameFields = futuNameFields(snap);

  const preMarket =
    assetType === "stock"
      ? mapFutuSessionQuote(
          snap.pre_price,
          snap.pre_change_val,
          snap.pre_change_rate,
          snap.pre_high_price,
          snap.pre_low_price,
          snap.pre_volume,
        )
      : undefined;
  const postMarket =
    assetType === "stock"
      ? mapFutuSessionQuote(
          snap.after_price,
          snap.after_change_val,
          snap.after_change_rate,
          snap.after_high_price,
          snap.after_low_price,
          snap.after_volume,
        )
      : undefined;
  const overnight =
    assetType === "stock"
      ? mapFutuSessionQuote(
          snap.overnight_price,
          snap.overnight_change_val,
          snap.overnight_change_rate,
          snap.overnight_high_price,
          snap.overnight_low_price,
          snap.overnight_volume,
        )
      : undefined;

  let activeSession: QuoteSession = "regular";
  if (assetType === "stock") {
    const phase = getUsMarketPhase();
    if (phase === "pre" && preMarket) activeSession = "pre";
    else if (phase === "post" && postMarket) activeSession = "post";
    else if (phase === "overnight" && overnight) activeSession = "overnight";
    else if (phase === "overnight" && postMarket) activeSession = "post";
    else if (phase === "closed" && postMarket) activeSession = "post";
    else if (phase === "closed" && overnight) activeSession = "overnight";
  }

  const base = {
    symbol: normalized,
    assetType,
    marketStatus: snap.suspension
      ? ("halted" as const)
      : snap.equity_valid === false
        ? ("suspended" as const)
        : ("open" as const),
    price,
    change,
    percentChange: prev ? (change / prev) * 100 : 0,
    high: Number(snap.high_price ?? 0),
    low: Number(snap.low_price ?? 0),
    open: Number(snap.open_price ?? 0),
    previousClose: prev,
    timestamp: msToSec(snap.update_time),
    ...(volume > 0 ? { volume } : {}),
    ...(turnover > 0 ? { turnover } : {}),
    ...(bid > 0 ? { bid } : {}),
    ...(ask > 0 ? { ask } : {}),
    ...(bidSize > 0 ? { bidSize } : {}),
    ...(askSize > 0 ? { askSize } : {}),
    ...nameFields,
    ...(preMarket ? { preMarket } : {}),
    ...(postMarket ? { postMarket } : {}),
    ...(overnight ? { overnight } : {}),
    activeSession,
    source: "futu" as const,
  } satisfies QuoteWithSource;

  return assetType === "stock" ? applyActiveExtendedPrice(base) : base;
}

function assertEquity(assetType: AssetType): void {
  if (assetType !== "stock" && assetType !== "hk" && assetType !== "cn") {
    throw new MarketDataError("Futu supports equities only", "futu");
  }
}

export const futuProvider: MarketDataProvider = {
  id: "futu",

  isConfigured() {
    return isFutuConfigured();
  },

  supports(assetType) {
    return assetType === "stock" || assetType === "hk" || assetType === "cn";
  },

  async getQuote(symbol, assetType) {
    assertEquity(assetType);
    const normalized = normalizeSymbol(symbol, assetType);
    const code = toFutuSymbol(normalized, assetType);
    const key = `futu:quote:v2:${normalized}`;

    try {
      return await cachedFetch(key, 15_000, async () => {
        const { data } = await futuRequest<{ snapshot_list?: SnapshotRow[] }>(
          "POST",
          "/api/v1.0/quote/snapshot",
          { body: { code_list: [code] } },
        );
        const snap = data.snapshot_list?.[0];
        if (!snap || !(Number(snap.last_price) > 0)) {
          throw new MarketDataError(`No Futu snapshot for ${code}`, "futu");
        }
        return mapFutuSnapshot(snap, normalized, assetType);
      });
    } catch (err) {
      throw new MarketDataError(
        err instanceof Error ? err.message : "Futu quote failed",
        "futu",
      );
    }
  },

  async getQuotes(items) {
    // Include CN — A-share indices (上证/深成/创业板) go through this path.
    const equityItems = items.filter(
      (i) =>
        i.assetType === "stock" ||
        i.assetType === "hk" ||
        i.assetType === "cn",
    );
    if (!equityItems.length) return [];

    try {
      const codes = equityItems.map((i) =>
        toFutuSymbol(normalizeSymbol(i.symbol, i.assetType), i.assetType),
      );
      // API max 400 symbols per request
      const chunkSize = 400;
      const byCode = new Map<string, SnapshotRow>();
      for (let i = 0; i < codes.length; i += chunkSize) {
        const chunk = codes.slice(i, i + chunkSize);
        const { data } = await futuRequest<{ snapshot_list?: SnapshotRow[] }>(
          "POST",
          "/api/v1.0/quote/snapshot",
          { body: { code_list: chunk } },
        );
        for (const s of data.snapshot_list ?? []) {
          if (s.code) byCode.set(s.code, s);
        }
      }
      const out: QuoteWithSource[] = [];
      for (const item of equityItems) {
        const normalized = normalizeSymbol(item.symbol, item.assetType);
        const code = toFutuSymbol(normalized, item.assetType);
        const snap = byCode.get(code);
        if (!snap || !(Number(snap.last_price) > 0)) continue;
        out.push(mapFutuSnapshot(snap, normalized, item.assetType));
      }
      return out;
    } catch {
      const results = await Promise.allSettled(
        equityItems.map((i) => futuProvider.getQuote(i.symbol, i.assetType)),
      );
      return results
        .filter(
          (r): r is PromiseFulfilledResult<QuoteWithSource> =>
            r.status === "fulfilled",
        )
        .map((r) => r.value);
    }
  },

  async getDailyCandles(symbol, assetType, from, to, opts) {
    return fetchKlines(symbol, assetType, from, to, 2, opts?.adjust);
  },

  async getMonthlyCandles(symbol, assetType, from, to, opts) {
    return fetchKlines(symbol, assetType, from, to, 4, opts?.adjust);
  },

  async getIntradayCandles(symbol, assetType, from, to, interval, opts) {
    // ktype: 1=1min, 6=5min — Futu history has no session flag; filter ET regular.
    const bars = await fetchKlines(
      symbol,
      assetType,
      from,
      to,
      interval === "5" ? 6 : 1,
    );
    if (!bars.length) {
      throw new MarketDataError(
        `Futu returned no ${interval}m klines`,
        "futu",
      );
    }
    if (assetType === "stock" && !opts?.extendedHours) {
      return filterUsRegularSessionBars(bars);
    }
    return bars;
  },

  searchSymbols: futuSearchSymbols,
};

async function fetchKlines(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  ktype: number,
  adjust: PriceAdjust = "forward",
): Promise<OhlcvBar[]> {
  assertEquity(assetType);
  const normalized = normalizeSymbol(symbol, assetType);
  const code = toFutuSymbol(normalized, assetType);
  // v4: minute K omits `start` and walks backward from exclusive `end`.
  const key = `futu:candle:v4:${ktype}:${adjust}:${normalized}:${from}:${to}`;

  const ttl =
    ktype === 1 || ktype === 6 ? 30_000 : ktype === 2 ? 60_000 : 120_000;
  return cachedFetch(key, ttl, async () => {
    const path = `/api/v1.0/quote/${encodeURIComponent(code)}/history-kline`;
    const byTime = new Map<number, OhlcvBar>();
    const minuteK = isMinuteOrSecondKtype(ktype);
    // Minute/second: `end` is exclusive at that day's 00:00 (market TZ). Pass
    // the next calendar day. Daily+ include the end day as-is.
    let endYmd = toDateYmd(to);
    if (minuteK) endYmd = addDaysYmd(endYmd, 1);
    const startYmd = toDateYmd(from);
    // With `start` set, Futu walks the range from the oldest side first — a
    // multi-day 1m window never reaches "now". Omit `start` for minute K and
    // page backward via `next_time` until we cover `from`.
    let cursorMs = 0;

    for (let page = 0; page < KLINE_MAX_PAGES; page++) {
      const query: Record<string, string | number> = {
        ktype,
        // Futu rehab: 0 = no adjust, 1 = forward (前复权), 2 = backward (后复权).
        autype: adjust === "none" ? 0 : adjust === "backward" ? 2 : 1,
        num: KLINE_PAGE_SIZE,
      };
      if (minuteK) {
        if (cursorMs > 0) query.next_time = cursorMs;
        else query.end = endYmd;
      } else {
        query.start = startYmd;
        query.end = endYmd;
      }

      const { data, nextTime, hasMore } = await futuRequest<{
        kline_list?: KlineRow[];
        next_time?: number;
      }>("GET", path, { query });

      const rows = data.kline_list ?? [];
      let oldestOnPage = Number.POSITIVE_INFINITY;
      for (const k of rows) {
        const time = msToSec(k.time_key);
        if (time < oldestOnPage) oldestOnPage = time;
        if (time < from || time > to) continue;
        byTime.set(time, {
          time,
          open: Number(k.open ?? 0),
          high: Number(k.high ?? 0),
          low: Number(k.low ?? 0),
          close: Number(k.close ?? 0),
          volume: Number(k.volume ?? 0),
        });
      }

      if (minuteK) {
        const cursor = nextTime ?? Number(data.next_time ?? 0);
        const coveredFrom = Number.isFinite(oldestOnPage) && oldestOnPage <= from;
        const more =
          !coveredFrom &&
          (hasMore === true || (cursor > 0 && rows.length >= KLINE_PAGE_SIZE));
        if (!more || !cursor) break;
        cursorMs = cursor;
        continue;
      }

      const cursor = nextTime ?? Number(data.next_time ?? 0);
      const more =
        hasMore === true ||
        (cursor > 0 && rows.length >= KLINE_PAGE_SIZE);
      if (!more || !cursor) break;

      // Daily+: paginate backward via next_time as the next page's end day.
      const nextEnd = toDateYmd(msToSec(cursor));
      if (nextEnd >= endYmd || nextEnd < startYmd) break;
      endYmd = nextEnd;
    }

    return [...byTime.values()].sort((a, b) => a.time - b.time);
  });
}
