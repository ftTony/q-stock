import { cachedFetch } from "@/lib/cache";
import { toLongbridgeSymbol, normalizeSymbol } from "@/lib/market/symbols";
import type { MarketDataProvider, QuoteWithSource } from "@/lib/market/types";
import { MarketDataError } from "@/lib/market/types";
import type { AssetType, OhlcvBar, SearchResult } from "@/lib/types";
import {
  dec,
  fetchLbHistoryBars,
  getQuoteCtx,
  hasLongbridgeCreds,
} from "@/lib/market/providers/longbridge-client";
import {
  applyActiveExtendedPrice,
  mapLbExtendedFields,
} from "@/lib/market/providers/longbridge-quote-map";
import {
  pickLocalizedStaticName,
  resolveLongbridgeNameBundles,
  type StaticNameBundle,
} from "@/lib/market/providers/longbridge-static-names";

function quoteNameFields(bundle: StaticNameBundle | undefined, assetType: AssetType) {
  if (!bundle) return {};
  const nameZh =
    bundle.nameCn?.trim() ||
    (assetType === "hk" ? bundle.nameHk?.trim() : undefined) ||
    undefined;
  const nameEn = bundle.nameEn?.trim() || undefined;
  // Legacy `name`: English-first for US, market-native for HK/CN (compat).
  const name = pickLocalizedStaticName(bundle, assetType, "en") || nameZh;
  return {
    ...(name ? { name } : {}),
    ...(nameZh ? { nameZh } : {}),
    ...(nameEn ? { nameEn } : {}),
  };
}

export {
  getLongbridgeFilings,
  getLongbridgeNews,
  getLongbridgeCompany,
  getLongbridgeExecutive,
  getLongbridgeEarnings,
  type LongbridgePressItem,
  type LongbridgeNewsItem,
  type LongbridgeCompanyProfile,
  type LongbridgeOfficer,
  type LongbridgeEarningsBundle,
} from "@/lib/market/providers/longbridge-content";

export const longbridgeProvider: MarketDataProvider = {
  id: "longbridge",

  isConfigured() {
    return hasLongbridgeCreds();
  },

  supports(assetType) {
    // Crypto quotes/candles go through Binance / Finnhub
    return assetType === "stock" || assetType === "hk" || assetType === "cn";
  },

  async getQuote(symbol, assetType) {
    if (assetType === "crypto") {
      throw new MarketDataError("Longbridge crypto not preferred", "longbridge");
    }
    const normalized = normalizeSymbol(symbol, assetType);
    const lbSym = toLongbridgeSymbol(normalized, assetType);
    const key = `lb:quote:v3:${assetType}:${normalized}`;

    try {
      return await cachedFetch(key, 15_000, async () => {
        const ctx = await getQuoteCtx();
        const [rows, nameBundles] = await Promise.all([
          ctx.quote([lbSym]),
          resolveLongbridgeNameBundles([{ symbol: normalized, assetType }]),
        ]);
        const q = rows[0];
        if (!q) {
          throw new MarketDataError(`No quote for ${lbSym}`, "longbridge");
        }
        const price = dec(q.lastDone);
        const prev = dec(q.prevClose);
        const change = price - prev;
        const percentChange = prev ? (change / prev) * 100 : 0;
        const volume = Number(q.volume ?? 0);
        const turnover = dec(
          (q as { turnover?: { toNumber(): number } | null }).turnover,
        );
        const nameFields = quoteNameFields(nameBundles.get(normalized), assetType);
        const extended = mapLbExtendedFields(q);
        let bid: number | undefined;
        let ask: number | undefined;
        let bidSize: number | undefined;
        let askSize: number | undefined;
        try {
          const depth = await ctx.depth(lbSym);
          const b0 = depth?.bids?.[0];
          const a0 = depth?.asks?.[0];
          const bp = b0?.price != null ? dec(b0.price) : 0;
          const ap = a0?.price != null ? dec(a0.price) : 0;
          if (bp > 0) bid = bp;
          if (ap > 0) ask = ap;
          if (b0?.volume != null && Number(b0.volume) > 0) {
            bidSize = Number(b0.volume);
          }
          if (a0?.volume != null && Number(a0.volume) > 0) {
            askSize = Number(a0.volume);
          }
        } catch {
          /* depth optional — LV1 may lack order book */
        }
        const base = {
          symbol: normalized,
          assetType,
          price,
          change,
          percentChange,
          high: dec(q.high),
          low: dec(q.low),
          open: dec(q.open),
          previousClose: prev,
          timestamp: Math.floor((q.timestamp?.getTime?.() ?? Date.now()) / 1000),
          ...(volume > 0 ? { volume } : {}),
          ...(turnover > 0 ? { turnover } : {}),
          ...(bid != null ? { bid } : {}),
          ...(ask != null ? { ask } : {}),
          ...(bidSize != null ? { bidSize } : {}),
          ...(askSize != null ? { askSize } : {}),
          ...nameFields,
          ...(extended.preMarket ? { preMarket: extended.preMarket } : {}),
          ...(extended.postMarket ? { postMarket: extended.postMarket } : {}),
          ...(extended.overnight ? { overnight: extended.overnight } : {}),
          activeSession: extended.activeSession,
          source: "longbridge" as const,
        } satisfies QuoteWithSource;
        return applyActiveExtendedPrice(base);
      });
    } catch (err) {
      throw new MarketDataError(
        err instanceof Error ? err.message : "Longbridge quote failed",
        "longbridge",
      );
    }
  },

  async getQuotes(items) {
    const equityItems = items.filter(
      (i) =>
        i.assetType === "stock" ||
        i.assetType === "hk" ||
        i.assetType === "cn",
    );
    if (!equityItems.length) return [];

    try {
      const ctx = await getQuoteCtx();
      const map = new Map(
        equityItems.map((i) => {
          const n = normalizeSymbol(i.symbol, i.assetType);
          return [toLongbridgeSymbol(n, i.assetType), { ...i, normalized: n }] as const;
        }),
      );
      const lbKeys = [...map.keys()];
      const [rows, nameBundles] = await Promise.all([
        ctx.quote(lbKeys),
        resolveLongbridgeNameBundles(
          equityItems.map((i) => ({
            symbol: normalizeSymbol(i.symbol, i.assetType),
            assetType: i.assetType,
          })),
        ),
      ]);
      const out: QuoteWithSource[] = [];
      for (const q of rows) {
        const meta = map.get(q.symbol);
        if (!meta) continue;
        const price = dec(q.lastDone);
        const prev = dec(q.prevClose);
        const change = price - prev;
        const volume = Number(q.volume ?? 0);
        const turnover = dec(
          (q as { turnover?: { toNumber(): number } | null }).turnover,
        );
        const nameFields = quoteNameFields(
          nameBundles.get(meta.normalized),
          meta.assetType,
        );
        const extended = mapLbExtendedFields(q);
        const base = {
          symbol: meta.normalized,
          assetType: meta.assetType,
          price,
          change,
          percentChange: prev ? (change / prev) * 100 : 0,
          high: dec(q.high),
          low: dec(q.low),
          open: dec(q.open),
          previousClose: prev,
          timestamp: Math.floor((q.timestamp?.getTime?.() ?? Date.now()) / 1000),
          ...(volume > 0 ? { volume } : {}),
          ...(turnover > 0 ? { turnover } : {}),
          ...nameFields,
          ...(extended.preMarket ? { preMarket: extended.preMarket } : {}),
          ...(extended.postMarket ? { postMarket: extended.postMarket } : {}),
          ...(extended.overnight ? { overnight: extended.overnight } : {}),
          activeSession: extended.activeSession,
          source: "longbridge" as const,
        } satisfies QuoteWithSource;
        out.push(applyActiveExtendedPrice(base));
      }
      return out;
    } catch {
      // fall back to sequential
      const results = await Promise.allSettled(
        equityItems.map((i) => longbridgeProvider.getQuote(i.symbol, i.assetType)),
      );
      return results
        .filter((r): r is PromiseFulfilledResult<QuoteWithSource> => r.status === "fulfilled")
        .map((r) => r.value);
    }
  },

  async getDailyCandles(symbol, assetType, from, to, opts) {
    const normalized = normalizeSymbol(symbol, assetType);
    const adjust = opts?.adjust ?? "forward";
    if (adjust === "backward") {
      return cachedFetch(`lb:candle:D:${adjust}:${normalized}:${from}:${to}`, 60_000, () =>
        deriveLbBackwardBars(symbol, assetType, from, to, 14, "intraday"),
      );
    }
    const key = `lb:candle:D:${adjust}:${normalized}:${from}:${to}`;
    return cachedFetch(key, 60_000, () =>
      fetchLbHistoryBars(symbol, assetType, from, to, 14, "intraday", adjust),
    );
  },

  async getMonthlyCandles(symbol, assetType, from, to, opts) {
    const normalized = normalizeSymbol(symbol, assetType);
    const adjust = opts?.adjust ?? "forward";
    if (adjust === "backward") {
      return cachedFetch(`lb:candle:M:${adjust}:${normalized}:${from}:${to}`, 120_000, () =>
        deriveLbBackwardBars(symbol, assetType, from, to, 16, "intraday"),
      );
    }
    const key = `lb:candle:M:${adjust}:${normalized}:${from}:${to}`;
    return cachedFetch(key, 120_000, () =>
      fetchLbHistoryBars(symbol, assetType, from, to, 16, "intraday", adjust),
    );
  },
  async getIntradayCandles(symbol, assetType, from, to, interval, opts) {
    // Period: Min_1=1, Min_5=4 (longbridge Node SDK enum)
    const period = interval === "5" ? 4 : 1;
    const extended = Boolean(opts?.extendedHours) && assetType === "stock";
    const tradeSession = extended ? "all" : "intraday";
    const normalized = normalizeSymbol(symbol, assetType);
    const key = `lb:candle:${interval}m:${tradeSession}:${normalized}:${from}:${to}`;
    return cachedFetch(key, 30_000, async () => {
      const bars = await fetchLbHistoryBars(
        symbol,
        assetType,
        from,
        to,
        period,
        tradeSession,
      );
      if (!bars.length) {
        throw new MarketDataError(
          `Longbridge returned no ${interval}m candles`,
          "longbridge",
        );
      }
      return bars;
    });
  },

  async searchSymbols(q, assetType): Promise<SearchResult[]> {
    if (assetType === "crypto") return [];
    const query = q.trim().toUpperCase();
    if (!query) return [];
    const type: AssetType =
      assetType === "hk" ? "hk" : assetType === "cn" ? "cn" : "stock";
    const cleaned = query
      .replace(/\.US$/i, "")
      .replace(/\.HK$/i, "")
      .replace(/^HK\./, "")
      .replace(/^SH\./, "")
      .replace(/^SZ\./, "")
      .replace(/^BJ\./, "");
    const sym = normalizeSymbol(cleaned, type);
    const display =
      type === "hk"
        ? `${sym}.HK`
        : type === "cn"
          ? sym
          : `${sym}.US`;
    // Synthetic exact-ticker echo — keep "(Longbridge)" so searchSymbols
    // prefers real keyword hits; enrichSearchResultNames fills the name.
    return [
      {
        symbol: sym,
        displaySymbol: display,
        description: `${sym} (Longbridge)`,
        assetType: type,
        type: type === "cn" ? "A-Share" : "Common Stock",
      },
    ];
  },
};

/**
 * Longbridge SDK has no backward (后复权) adjust type — derive it from the
 * none/forward pair. r(t) = none/fwd is the cumulative adjustment factor
 * between bar t and now, so bk(t) = fwd(t) × r(tFirst) anchors the window's
 * first bar at its raw price and rescales the rest. Shape matches Futu
 * autype=2; absolute level is anchored to this window (not listing date).
 */
async function deriveLbBackwardBars(
  symbol: string,
  assetType: AssetType,
  from: number,
  to: number,
  period: number,
  session: "intraday" | "all",
): Promise<OhlcvBar[]> {
  const [rawBars, fwdBars] = await Promise.all([
    fetchLbHistoryBars(symbol, assetType, from, to, period, session, "none"),
    fetchLbHistoryBars(symbol, assetType, from, to, period, session, "forward"),
  ]);
  if (!rawBars.length || !fwdBars.length) return fwdBars;
  const fwdByTime = new Map(fwdBars.map((b) => [b.time, b.close]));
  let rFirst: number | null = null;
  for (const b of rawBars) {
    const c = fwdByTime.get(b.time);
    if (c && c > 0 && b.close > 0) {
      rFirst = b.close / c;
      break;
    }
  }
  if (!rFirst || !Number.isFinite(rFirst) || rFirst <= 0) return fwdBars;
  const factor = rFirst;
  return fwdBars.map((b) => ({
    ...b,
    open: b.open * factor,
    high: b.high * factor,
    low: b.low * factor,
    close: b.close * factor,
  }));
}
