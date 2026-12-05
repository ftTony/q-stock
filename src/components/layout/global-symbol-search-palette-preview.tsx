"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  MarketBadge,
  SearchSpinner,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";
import { SearchPreviewSpark } from "@/components/layout/search-preview-spark";
import { useSearchPreviewSpark } from "@/components/layout/use-search-preview-spark";
import { ChangeAbs, ChangePct, PriceText } from "@/components/market/price";
import { useCompanyProfile } from "@/hooks/query/use-company-profile";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";

type Props = {
  hit: SearchHit | null;
  emptyHint: string;
  openLabel: string;
  /** Kept for callers; market is shown via MarketBadge only. */
  marketLabel: string;
  onOpen: () => void;
};

/**
 * Search palette right rail — one composition:
 * identity + quote → spark fills mid → dual CTA foot.
 */
export function GlobalSymbolSearchPalettePreview({
  hit,
  emptyHint,
  openLabel,
  onOpen,
}: Props) {
  const t = useTranslations("common");
  const locale = useLocale();
  const deferredHit = useDeferredValue(hit);
  const [logoFailed, setLogoFailed] = useState(false);
  const quoteQuery = useSymbolQuote(
    deferredHit?.symbol ?? "",
    deferredHit?.assetType ?? "stock",
    {
      enabled: Boolean(deferredHit),
      refetchInterval: false,
    },
  );
  const companyQuery = useCompanyProfile(
    deferredHit?.symbol ?? "",
    deferredHit?.assetType ?? "stock",
    locale,
    { enabled: Boolean(deferredHit) },
  );
  const spark = useSearchPreviewSpark(
    deferredHit?.symbol ?? "",
    deferredHit?.assetType ?? "stock",
    Boolean(deferredHit),
  );
  const quote = quoteQuery.data?.quote ?? null;
  const quoteBusy = quoteQuery.isFetching && !quote;
  const logoUrl = companyQuery.data?.profile?.logo?.trim() || "";
  const showLogo = Boolean(logoUrl) && !logoFailed;
  const sparkUp =
    quote != null
      ? quote.percentChange >= 0
      : (spark.closes?.at(-1) ?? 0) >= (spark.closes?.[0] ?? 0);

  useEffect(() => {
    setLogoFailed(false);
  }, [deferredHit?.symbol, deferredHit?.assetType, logoUrl]);

  if (!hit) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-[12px] leading-relaxed text-[var(--muted)]">
        {emptyHint}
      </div>
    );
  }

  const letter = (hit.symbol.trim()[0] || "?").toUpperCase();

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      {/* Identity left · quote right — fills the band, no dead corner */}
      <div className="flex shrink-0 items-start justify-between gap-2 px-3 pb-2.5 pt-3">
        <div className="flex min-w-0 items-start gap-2">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]"
            aria-hidden
          >
            {showLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote broker/Finnhub logos
              <img
                key={logoUrl}
                src={logoUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain p-0.5"
                onError={() => setLogoFailed(true)}
              />
            ) : (
              <span className="text-[12px] font-semibold tabular-nums text-[var(--muted)]">
                {letter}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <MarketBadge assetType={hit.assetType} />
              <p className="truncate text-[14px] font-semibold tabular-nums tracking-tight text-[var(--foreground)]">
                {hit.symbol}
              </p>
            </div>
            {hit.description ? (
              <p className="mt-0.5 truncate text-[11px] leading-snug text-[var(--muted)]">
                {hit.description}
              </p>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 pt-0.5 text-right tabular-nums">
          {quoteBusy ? (
            <SearchSpinner className="ml-auto h-3.5 w-3.5" />
          ) : quote && quote.price > 0 ? (
            <>
              <p className="text-[17px] font-semibold leading-none tracking-tight">
                <PriceText value={quote.price} change={quote.change} />
              </p>
              <p className="mt-1 flex items-center justify-end gap-1 text-[11px] leading-none">
                <ChangeAbs value={quote.change} />
                <ChangePct value={quote.percentChange} />
              </p>
            </>
          ) : (
            <p className="text-[12px] text-[var(--muted)]">—</p>
          )}
        </div>
      </div>

      {/* Spark owns the mid surface — fills leftover height */}
      <div className="relative min-h-[6.5rem] flex-1 border-y border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/40">
        {spark.closes && spark.closes.length >= 2 ? (
          <div className="absolute inset-0">
            <SearchPreviewSpark closes={spark.closes} up={sparkUp} />
          </div>
        ) : (
          <div className="flex h-full min-h-[6.5rem] items-center justify-center px-3 text-[11px] text-[var(--muted)]">
            {spark.loading
              ? t("globalSearchPreviewSparkLoading")
              : t("globalSearchPreviewSparkEmpty")}
          </div>
        )}
        <p className="pointer-events-none absolute bottom-2 left-3 z-[1] text-[10px] font-medium leading-none text-[var(--foreground)]/55">
          {t("globalSearchPreviewSparkInterval", { symbol: hit.symbol })}
        </p>
      </div>

      <div className="shrink-0 p-3">
        <button
          type="button"
          onClick={onOpen}
          className="qt-btn qt-btn-primary h-8 w-full justify-center px-2 text-[12px] font-medium"
        >
          {openLabel}
        </button>
      </div>
    </div>
  );
}
