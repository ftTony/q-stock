"use client";

import { memo, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { GlobalSymbolSearch } from "@/components/layout/global-symbol-search";
import { ChangeAbs, ChangePct, PriceText } from "@/components/market/price";
import { prefetchSymbolSeoAboutDrawer } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { useLiveSymbolQuote } from "@/components/symbol/hooks/use-live-symbol-quote";

import {
  SymbolFeedStatus,
  type FeedStatusKind,
} from "@/components/symbol/quote/symbol-feed-status";
import { SymbolShareMenu } from "@/components/symbol/quote/symbol-share-menu";
import { SymbolQuoteInlineStats } from "@/components/symbol/quote/symbol-quote-inline-stats";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-panel";
import { useNetworkOnline } from "@/hooks/use-network-online";
import {
  DATA_FETCH_EMPTY_EN,
  quoteEmptyKey,
} from "@/lib/network/data-fetch-empty-label";
import { primaryQuoteDisplay } from "@/lib/market/extended-hours";
import { isMarketIndexSymbol } from "@/lib/market/indices";
import { displayName, localizedNameFromQuote } from "@/lib/market-names";
import { useSymbolQuoteFeedStore } from "@/stores/symbol-quote-feed-store";
import type { AssetType, Quote } from "@/lib/types";

type TabItem = { id: SymbolTab; label: string };

type Props = {
  symbol: string;
  assetType: AssetType;
  /** Optional override; default is the live quote island subscription. */
  quote?: Quote | null;
  boundRuleName?: string | null;
  onOpenPlan?: () => void;
  /** Open paper-trade dock (side: desk; stack: ticket). */
  onOpenTrade?: () => void;
  /** Override button label (stack uses「下单」). */
  tradeButtonLabel?: string;
  /** Desktop secondary tabs in the quote strip (H5 tabs live under the chart). */
  tabs?: TabItem[];
  tab?: SymbolTab;
  onTabChange?: (id: SymbolTab) => void;
  /** Open SSR about / SEO copy (drawer) — keeps crawl text out of bottom chrome. */
  aboutLabel?: string;
  onOpenAbout?: () => void;
  /** Live quote feed status (WS push / delayed poll / offline). */
  feedStatus?: FeedStatusKind;
  /**
   * Stack desktop: fill the mid strip with open/high/low/vol
   * (side layout uses Chart/Derivatives/Fundamentals tabs instead).
   */
  showInlineStats?: boolean;
};

/** Drop noisy copy suffixes for the compact chip; full name stays in title. */
function ruleChipLabel(name: string): string {
  return name
    .replace(/\s*\(copy\)\s*$/i, "")
    .replace(/\s*（copy）\s*$/i, "")
    .replace(/\s*\(副本\)\s*$/, "")
    .replace(/\s*（副本）\s*$/, "")
    .trim();
}

export const SymbolQuoteBar = memo(function SymbolQuoteBar({
  symbol,
  assetType,
  quote: quoteProp,
  boundRuleName = null,
  onOpenPlan,
  onOpenTrade,
  tradeButtonLabel,
  tabs,
  tab,
  onTabChange,
  aboutLabel,
  onOpenAbout,
  feedStatus: feedStatusProp,
  showInlineStats = false,
}: Props) {
  const t = useTranslations("symbol");
  const tRail = useTranslations("symbolRail");
  const locale = useLocale();
  const online = useNetworkOnline();
  const {
    quote: liveQuote,
    updatedAt,
    errorKind,
    refetchQuote,
  } = useLiveSymbolQuote(symbol, assetType);
  const quote = quoteProp !== undefined ? quoteProp : liveQuote;
  const feedFromStore = useSymbolQuoteFeedStore((s) => s.status);
  const feedStatus = feedStatusProp ?? feedFromStore;
  const quoteEmptyKind =
    errorKind ?? (!quote && !online ? ("offline" as const) : null);
  const showQuoteEmpty = !quote && Boolean(quoteEmptyKind);
  const quoteEmptyLabel = quoteEmptyKind
    ? (() => {
        const key = quoteEmptyKey(quoteEmptyKind);
        return t.has(key)
          ? t(key)
          : DATA_FETCH_EMPTY_EN[quoteEmptyKind].quote;
      })()
    : null;
  const asOfLabel =
    quote &&
    updatedAt &&
    (feedStatus === "offline" || feedStatus === "delayed" || !online)
      ? t.has("dataAsOf")
        ? t("dataAsOf", {
            time: updatedAt.toLocaleTimeString(locale, {
              hour: "2-digit",
              minute: "2-digit",
            }),
          })
        : `As of ${updatedAt.toLocaleTimeString(locale, {
            hour: "2-digit",
            minute: "2-digit",
          })}`
      : null;
  const chipName = boundRuleName ? ruleChipLabel(boundRuleName) : null;
  const showTabs = Boolean(tabs?.length && onTabChange && tab);

  function onTabKeyDown(e: ReactKeyboardEvent, index: number) {
    if (!tabs?.length || !onTabChange) return;
    const last = tabs.length - 1;
    let next = index;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      next = index >= last ? 0 : index + 1;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      next = index <= 0 ? last : index - 1;
    } else if (e.key === "Home") {
      e.preventDefault();
      next = 0;
    } else if (e.key === "End") {
      e.preventDefault();
      next = last;
    } else {
      return;
    }
    onTabChange(tabs[next]!.id);
    const btn = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>(
      '[role="tab"]',
    )[next];
    btn?.focus();
  }
  const companyName = displayName(
    symbol,
    assetType,
    localizedNameFromQuote(quote, locale),
    locale,
  );
  const primaryQuote = quote ? primaryQuoteDisplay(quote) : null;
  const showCompanyName =
    Boolean(companyName) &&
    companyName.toUpperCase() !== symbol.toUpperCase();

  // H5: only show when a rule is bound (chip). Unbound「计划」duplicates the
  // under-chart segment and crowds the quote row. Desktop keeps unbound affordance.
  const ruleBtn = onOpenPlan ? (
    chipName ? (
      <button
        type="button"
        onClick={onOpenPlan}
        title={tRail("ruleBadgeBound", { name: boundRuleName! })}
        className="inline-flex h-7 max-w-[4.25rem] items-center truncate rounded-none border border-[var(--brand)]/30 bg-[var(--brand-soft)] px-1.5 text-[11px] font-medium leading-none tracking-[-0.1px] text-[var(--brand-text)] sm:max-w-[10rem] sm:px-2.5 sm:text-[12px] xl:max-w-[13rem]"
      >
        {chipName}
      </button>
    ) : (
      <button
        type="button"
        onClick={onOpenPlan}
        title={tRail("ruleBadgeUnbound")}
        className="hidden h-7 items-center text-[11px] text-[var(--muted)] hover:text-[var(--brand-text)] sm:text-[12px] lg:inline-flex"
      >
        {tRail("plan")}
      </button>
    )
  ) : null;

  return (
    <div className="aw-quote-bar wb-edge-b flex max-w-full flex-col overflow-hidden bg-[var(--aw-canvas)] lg:flex-row lg:items-stretch">
      {/*
        H5: back · ticker/price · search · (bound-rule chip) · trade.
        Unbound plan lives only in under-chart segment.
      */}
      <div className="flex h-full min-h-0 w-full min-w-0 max-w-full items-stretch px-1.5 sm:px-3 lg:flex-1 lg:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-hidden sm:gap-1.5">
          <Link
            href="/markets"
            className="relative -left-1 inline-flex h-9 w-8 shrink-0 items-center justify-center text-[var(--muted)] lg:hidden"
            aria-label={t("back")}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <path
                d="M15 18l-6-6 6-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>

          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden sm:gap-1.5 lg:w-[26rem] lg:flex-none lg:shrink-0 lg:items-baseline lg:gap-2">
            <span className="aw-ticker shrink-0" title={symbol}>
              {symbol}
            </span>
            {showCompanyName ? (
              <span
                className="aw-caption hidden max-w-[8rem] shrink-0 truncate md:inline lg:max-w-[12rem]"
                title={companyName}
              >
                {companyName}
              </span>
            ) : null}
            {quote && primaryQuote ? (
              <>
                <div className="aw-price shrink-0 tabular-nums">
                  <PriceText
                    value={primaryQuote!.price}
                    change={primaryQuote!.change}
                  />
                </div>
                <div className="inline-flex shrink-0 items-center gap-1.5 text-[12px] tabular-nums leading-none tracking-[-0.12px] sm:text-[13px]">
                  <ChangeAbs value={primaryQuote!.change} />
                  <ChangePct value={primaryQuote!.percentChange} />
                </div>
                {primaryQuote!.session !== "regular" ? (
                  <span className="inline-flex h-4 shrink-0 items-center rounded border border-[var(--border)] px-1 text-[9px] font-medium leading-none text-[var(--muted)]">
                    {t(
                      primaryQuote!.session === "pre"
                        ? "quoteSessionPre"
                        : primaryQuote!.session === "post"
                          ? "quoteSessionPost"
                          : "quoteSessionOvernight",
                    )}
                  </span>
                ) : null}
              </>
            ) : quote ? (
              <span className="aw-caption">{t("quoteExtendedUnavailable")}</span>
            ) : showQuoteEmpty ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <span className="aw-caption truncate">
                  {quoteEmptyLabel ?? "—"}
                </span>
                <button
                  type="button"
                  className="qt-btn qt-btn-ghost h-6 shrink-0 px-1.5 text-[11px]"
                  onClick={() => void refetchQuote()}
                >
                  {t.has("networkRetry") ? t("networkRetry") : "Retry"}
                </button>
              </span>
            ) : (
              <span className="aw-caption">—</span>
            )}
          </div>

          {/* Side: Chart/Derivatives/Fundamentals. Stack: compact open/high/low/vol. */}
          <div className="hidden min-w-0 flex-1 items-stretch lg:flex">
            {showTabs ? (
              <>
                <span
                  aria-hidden
                  className="mx-2 h-4 w-px shrink-0 self-center bg-[var(--aw-hairline,var(--border))]"
                />
                <div className="min-w-0 flex-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div
                    role="tablist"
                    aria-label={t("chartTab")}
                    className="flex h-full w-max items-stretch"
                  >
                    {tabs!.map((item, index) => {
                      const selected = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          id={`symbol-quote-tab-${item.id}`}
                          aria-selected={selected}
                          aria-controls="symbol-main-panel"
                          tabIndex={selected ? 0 : -1}
                          onClick={() => onTabChange!(item.id)}
                          onKeyDown={(e) => onTabKeyDown(e, index)}
                          data-active={selected}
                          className="aw-tab aw-tab-quote"
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : showInlineStats && quote ? (
              <>
                <span
                  aria-hidden
                  className="mx-2 h-4 w-px shrink-0 self-center bg-[var(--aw-hairline,var(--border))]"
                />
                <SymbolQuoteInlineStats
                  quote={quote}
                  hideVolume={isMarketIndexSymbol(symbol)}
                />
              </>
            ) : null}
          </div>
        </div>

        <div className="aw-quote-actions relative z-10 flex shrink-0 items-center gap-0.5 pl-1 sm:gap-1 sm:pl-2 lg:gap-2 lg:pl-3">
          {/* H5 only: tap to float search over the price row; desktop keeps its topbar search. */}
          <GlobalSymbolSearch compactOnMobile className="lg:hidden" />
          {feedStatus ? (
            <SymbolFeedStatus kind={feedStatus} asOf={asOfLabel} />
          ) : null}
          {onOpenAbout && aboutLabel ? (
            <button
              type="button"
              onMouseEnter={() => {
                void prefetchSymbolSeoAboutDrawer();
              }}
              onFocus={() => {
                void prefetchSymbolSeoAboutDrawer();
              }}
              onClick={onOpenAbout}
              title={aboutLabel}
              aria-label={aboutLabel}
              className="inline-flex h-7 shrink-0 items-center rounded-none px-1.5 text-[11px] text-[var(--muted)] hover:text-[var(--brand-text)] sm:px-2 sm:text-[12px]"
            >
              {aboutLabel}
            </button>
          ) : null}
          {ruleBtn}
          {/* Desktop only — H5 uses SymbolMobileTradeBar (aw-btn-pill beats Tailwind `hidden`). */}
          {onOpenTrade ? (
            <div className="hidden lg:contents">
              <button
                type="button"
                onClick={onOpenTrade}
                className="aw-btn-pill"
                title={tradeButtonLabel ?? t("tradeDock")}
                data-tour="rail-order"
                data-guide-primary=""
              >
                {tradeButtonLabel ?? t("tradeDock")}
              </button>
            </div>
          ) : null}
          <div className="hidden lg:contents">
            <SymbolShareMenu
              symbol={symbol}
              price={quote?.price ?? null}
              changePct={quote?.percentChange ?? null}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
