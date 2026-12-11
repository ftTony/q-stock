/**
 * Warm route + quote/candles (+ optional chart chunk) before soft-nav to a symbol.
 * Used by search palette / mobile search — mirrors recent-tabs prefetch.
 */

import type { QueryClient } from "@tanstack/react-query";
import { prefetchSymbolHot } from "@/lib/symbol/prefetch-symbol-hot";
import type { AssetType } from "@/lib/types";

type PrefetchableRouter = {
  prefetch: (href: string) => void;
};

export function warmSymbolNav(
  router: PrefetchableRouter,
  qc: QueryClient,
  assetType: string,
  symbol: string,
  opts?: { chartChunk?: boolean },
): string {
  const sym = symbol.trim();
  const href = `/symbol/${assetType}/${encodeURIComponent(sym)}`;
  try {
    router.prefetch(href);
  } catch {
    /* ignore prefetch failures */
  }
  prefetchSymbolHot(qc, assetType as AssetType, sym);
  if (opts?.chartChunk) {
    void import("@/components/symbol/chart/symbol-chart-section");
    void import("klinecharts");
  }
  return href;
}
