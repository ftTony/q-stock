/**
 * Warm quote + candles for soft-nav between recent symbol tabs.
 * Deduped in-flight; skips when React Query still fresh.
 */

import type { QueryClient } from "@tanstack/react-query";
import { readChartUiSettings } from "@/components/charts/candle-chart-settings";
import { fetchJson } from "@/lib/query/fetch-json";
import { queryKeys } from "@/lib/query/keys";
import { mergeQuoteIntegrity } from "@/lib/market/quote-integrity";
import { sanitizeCandleSeries } from "@/lib/symbol/candle-integrity";
import {
  peekCandleCacheMeta,
  writeCandleCache,
  type CandleCacheKeyParts,
} from "@/lib/symbol/candle-local-cache";
import { mergeCandleBars } from "@/lib/symbol/merge-candle-bars";
import {
  quoteCacheKey,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import { resolveInitialResolution } from "@/lib/symbol/symbol-view-prefs";
import {
  isIntradayResolution,
  type AssetType,
  type CandleResolution,
  type OhlcvBar,
  type Quote,
} from "@/lib/types";

const inflight = new Set<string>();
const CANDLES_TIMEOUT_MS = 25_000;
const MAX_BARS_INTRADAY = 900;
const MAX_BARS_DAILY = 2200;

type QuotePayload = { quote?: Quote | null };
type CandlesPayload = { bars?: OhlcvBar[]; candles?: OhlcvBar[]; hasMore?: boolean };

function candlesUrl(
  symbol: string,
  assetType: AssetType,
  resolution: CandleResolution,
  extras: { extendedHours?: boolean; adjust?: string },
): string {
  const params = new URLSearchParams({
    symbol,
    assetType,
    resolution,
    indicators: "0",
  });
  if (
    extras.extendedHours &&
    assetType === "stock" &&
    isIntradayResolution(resolution)
  ) {
    params.set("extended", "1");
  }
  if (extras.adjust) params.set("adjust", extras.adjust);
  return `/api/candles?${params.toString()}`;
}

function isFresh(qc: QueryClient, key: readonly unknown[], staleMs: number): boolean {
  const state = qc.getQueryState(key);
  if (!state?.data) return false;
  return Date.now() - (state.dataUpdatedAt ?? 0) < staleMs;
}

/** Prefetch quote + preferred-resolution candles for a symbol soft-nav. */
export function prefetchSymbolHot(
  qc: QueryClient,
  assetType: AssetType,
  symbol: string,
): void {
  const sym = symbol.toUpperCase().trim();
  if (!sym) return;

  const chart = readChartUiSettings();
  const resolution = resolveInitialResolution(assetType, sym);
  const extendedHours = Boolean(
    chart.includeExtendedHours &&
      assetType === "stock" &&
      isIntradayResolution(resolution),
  );
  const adjust = chart.priceAdjust ?? "forward";
  const gate = `${assetType}:${sym}:${resolution}:${extendedHours ? "e" : "r"}:${adjust}`;
  if (inflight.has(gate)) return;
  inflight.add(gate);

  const quoteKey = queryKeys.symbol.quote(assetType, sym);
  const candleKey = queryKeys.symbol.candles(
    assetType,
    sym,
    resolution,
    extendedHours,
    adjust,
  );
  const cacheParts: CandleCacheKeyParts = {
    assetType,
    symbol: sym,
    resolution,
    extendedHours,
    adjust,
  };

  // Seed RQ from session candle memory so the next page can skip empty mount.
  const mem = peekCandleCacheMeta(cacheParts);
  if (mem?.bars?.length && !qc.getQueryData(candleKey)) {
    qc.setQueryData<OhlcvBar[]>(candleKey, mem.bars);
  }

  const quoteStale = 30_000;
  const candleStale = isIntradayResolution(resolution) ? 20_000 : 90_000;

  const tasks: Promise<unknown>[] = [];

  if (!isFresh(qc, quoteKey, quoteStale)) {
    tasks.push(
      fetchJson<QuotePayload>(
        `/api/quotes?symbol=${encodeURIComponent(sym)}&assetType=${assetType}`,
      )
        .then((data) => {
          if (!data?.quote || !(data.quote.price > 0)) return;
          const prev = qc.getQueryData<QuotePayload>(quoteKey)?.quote ?? null;
          const merged = mergeQuoteIntegrity(prev, data.quote, "rest");
          const next = { quote: merged ?? data.quote };
          qc.setQueryData(quoteKey, next);
          void writeJsonCache(quoteCacheKey(assetType, sym), next);
        })
        .catch(() => undefined),
    );
  }

  if (!isFresh(qc, candleKey, candleStale)) {
    tasks.push(
      fetchJson<CandlesPayload>(
        candlesUrl(sym, assetType, resolution, {
          extendedHours,
          adjust,
        }),
        { timeoutMs: CANDLES_TIMEOUT_MS },
      )
        .then((data) => {
          const next = sanitizeCandleSeries(data.bars ?? data.candles ?? []);
          if (!next.length) return;
          const maxBars = isIntradayResolution(resolution)
            ? MAX_BARS_INTRADAY
            : MAX_BARS_DAILY;
          const prev = qc.getQueryData<OhlcvBar[]>(candleKey);
          const merged = mergeCandleBars(prev, next, maxBars);
          qc.setQueryData(candleKey, merged);
          void writeCandleCache(cacheParts, merged);
        })
        .catch(() => undefined),
    );
  }

  void Promise.all(tasks).finally(() => {
    inflight.delete(gate);
  });
}
