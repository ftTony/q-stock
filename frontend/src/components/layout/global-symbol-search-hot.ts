import type { SearchHit } from "@/components/layout/global-symbol-search-shared";
import type { SearchMarketFilter } from "@/hooks/use-global-symbol-search";
import { seededDisplayName } from "@/lib/market-names";
import {
  POPULAR_CN,
  POPULAR_CRYPTO,
  POPULAR_HK,
  POPULAR_STOCKS,
  type AssetType,
} from "@/lib/types";

const HOT_CAP = 8;

function sliceHits(
  assetType: AssetType,
  symbols: readonly string[],
  locale: string,
): SearchHit[] {
  return symbols.slice(0, HOT_CAP).map((symbol) => ({
    symbol,
    assetType,
    description: seededDisplayName(symbol, assetType, locale) ?? "",
  }));
}

/** Hardcoded popular seeds for empty palette — no network. */
export function hotSearchHits(
  market: SearchMarketFilter,
  locale: string,
): SearchHit[] {
  if (market === "stock") return sliceHits("stock", POPULAR_STOCKS, locale);
  if (market === "hk") return sliceHits("hk", POPULAR_HK, locale);
  if (market === "cn") return sliceHits("cn", POPULAR_CN, locale);
  if (market === "crypto") return sliceHits("crypto", POPULAR_CRYPTO, locale);

  // all — mix a few from each market
  return [
    ...sliceHits("stock", POPULAR_STOCKS, locale).slice(0, 3),
    ...sliceHits("hk", POPULAR_HK, locale).slice(0, 2),
    ...sliceHits("cn", POPULAR_CN, locale).slice(0, 2),
    ...sliceHits("crypto", POPULAR_CRYPTO, locale).slice(0, 2),
  ];
}
