"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import {
  MarketBadge,
  SearchSpinner,
  type SearchHit,
} from "@/components/layout/global-symbol-search-shared";
import { ChangeAbs, ChangePct, PriceText } from "@/components/market/price";
import { IconHeart } from "@/components/ui/icon-heart";
import { useCompanyProfile } from "@/hooks/query/use-company-profile";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";

type Props = {
  hit: SearchHit | null;
  emptyHint: string;
  openLabel: string;
  marketLabel: string;
  watchAdd: string;
  watchIn: string;
  inWatchlist: boolean;
  watchPending: boolean;
  onOpen: () => void;
  onToggleWatch: () => void;
};

/** Right pane: meta + last/change + actions. One quote for active hit only. */
export function GlobalSymbolSearchPalettePreview({
  hit,
  emptyHint,
  openLabel,
  marketLabel,
  watchAdd,
  watchIn,
  inWatchlist,
  watchPending,
  onOpen,
  onToggleWatch,
}: Props) {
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
  const quote = quoteQuery.data?.quote ?? null;
  const quoteBusy = quoteQuery.isFetching && !quote;
  const logoUrl = companyQuery.data?.profile?.logo?.trim() || "";
  const showLogo = Boolean(logoUrl) && !logoFailed;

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
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-w-0 space-y-2.5 border-b border-[var(--aw-hairline,var(--border))] px-4 py-3">
        <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
          <MarketBadge assetType={hit.assetType} />
          <span className="truncate">{marketLabel}</span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]"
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
                <span className="text-[13px] font-semibold tabular-nums text-[var(--muted)]">
                  {letter}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[17px] font-semibold tabular-nums tracking-tight text-[var(--foreground)]">
                {hit.symbol}
              </p>
              {hit.description ? (
                <p className="mt-0.5 truncate text-[12px] leading-snug text-[var(--muted)]">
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
                <p className="text-[16px] font-semibold leading-none tracking-tight">
                  <PriceText value={quote.price} change={quote.change} />
                </p>
                <p className="mt-1.5 flex items-center justify-end gap-1.5 text-[11px] leading-none">
                  <ChangeAbs value={quote.change} />
                  <ChangePct value={quote.percentChange} />
                </p>
              </>
            ) : (
              <p className="text-[11px] text-[var(--muted)]">—</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-2 p-3">
        <button
          type="button"
          onClick={onOpen}
          className="qt-btn qt-btn-primary h-8 w-full shrink-0 justify-center whitespace-nowrap px-2 text-[12px] font-medium"
        >
          {openLabel}
        </button>
        <button
          type="button"
          onClick={onToggleWatch}
          aria-pressed={inWatchlist || undefined}
          className="qt-btn inline-flex h-8 w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] px-2 text-[12px] text-[var(--foreground)] hover:bg-[var(--aw-parchment,var(--surface-2))]"
        >
          {watchPending ? (
            <SearchSpinner className="h-3.5 w-3.5" />
          ) : (
            <IconHeart
              filled={inWatchlist}
              className={`h-3.5 w-3.5 ${inWatchlist ? "text-[#e11d48]" : ""}`}
            />
          )}
          {inWatchlist ? watchIn : watchAdd}
        </button>
      </div>
    </div>
  );
}
