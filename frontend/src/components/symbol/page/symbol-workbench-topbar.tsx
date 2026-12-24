"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { TopBarActions } from "@/components/layout/topbar-actions";
import { GlobalSymbolSearch } from "@/components/layout/global-symbol-search";
import { MarketCredentialsPrompt } from "@/components/settings/market-credentials-prompt";
import { SymbolRecentTabs } from "@/components/symbol/page/symbol-recent-tabs";
import { SymbolWorkbenchCapabilityStrip } from "@/components/symbol/page/symbol-workbench-capability-strip";
import { IconWatchlistExpand } from "@/components/symbol/watchlist/watchlist-toggle-icons";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { useMarketCredsPromptVisible } from "@/hooks/use-market-creds-prompt-visible";
import { SYMBOL_PAGE_SHORTCUTS_NAMESPACES } from "@/i18n/symbol-page-namespaces";
import { prefetchSymbolLayoutSettingsModal } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { subscribeSymbolShortcut } from "@/lib/shortcuts/bus";
import type { AssetType } from "@/lib/types";
import type {
  LayoutMode,
  LayoutModuleKey,
  SymbolLayoutPrefs,
} from "@/components/symbol/hooks/use-symbol-layout-prefs";

const SymbolLayoutSettingsModal = dynamic(
  () =>
    prefetchSymbolLayoutSettingsModal().then((m) => ({
      default: m.SymbolLayoutSettingsModal,
    })),
  { ssr: false },
);

type Props = {
  symbol: string;
  assetType: AssetType;
  layoutPrefs: SymbolLayoutPrefs;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onModuleChange: (key: LayoutModuleKey, value: boolean) => void;
  onResetLayout: () => void;
  /** When left watchlist is collapsed — expand control lives here (not quote bar). */
  showWatchlistExpand?: boolean;
  onExpandWatchlist?: () => void;
};

/**
 * Desktop-only chrome above the quote bar.
 * Sits beside the watchlist head so Logo | 自选 | indices share one hairline.
 */
export function SymbolWorkbenchTopbar({
  symbol,
  assetType,
  layoutPrefs,
  onLayoutModeChange,
  onModuleChange,
  onResetLayout,
  showWatchlistExpand = false,
  onExpandWatchlist,
}: Props) {
  const t = useTranslations("symbolLayout");
  const tSymbol = useTranslations("symbol");
  const { visible: promptVisible } = useMarketCredsPromptVisible();
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<
    "layout" | "chart" | "shortcuts"
  >("layout");

  useEffect(() => {
    return subscribeSymbolShortcut((cmd) => {
      if (cmd === "openShortcutsSettings") {
        setSettingsTab("shortcuts");
        setLayoutOpen(true);
      }
      if (
        cmd === "openChartWorkbenchSettings" ||
        cmd === "chartSettings"
      ) {
        setSettingsTab("chart");
        setLayoutOpen(true);
      }
    });
  }, []);

  return (
    <>
      <div className="aw-workbench-topbar wb-edge-b box-border hidden h-[var(--wb-topbar-h,40px)] max-h-[var(--wb-topbar-h,40px)] min-h-[var(--wb-topbar-h,40px)] shrink-0 items-stretch gap-2 overflow-hidden bg-[var(--aw-canvas)] px-2 lg:flex">
        {showWatchlistExpand && onExpandWatchlist ? (
          <div className="flex shrink-0 items-center gap-1.5 self-center pr-0.5">
            <button
              type="button"
              className="aw-watchlist-expand-btn"
              aria-label={tSymbol("watchlistExpand")}
              title={tSymbol("watchlistExpand")}
              onClick={onExpandWatchlist}
            >
              <IconWatchlistExpand className="h-4 w-4" />
            </button>
            <span
              aria-hidden
              className="h-5 w-px shrink-0 bg-[var(--aw-hairline,var(--border))]"
            />
          </div>
        ) : null}
        <div className="flex min-h-0 min-w-0 flex-1 items-stretch overflow-hidden">
          <div
            className={`flex min-h-0 min-w-0 items-stretch overflow-hidden ${
              promptVisible ? "w-1/2 max-w-[50%] shrink-0" : "flex-1"
            }`}
          >
            <SymbolRecentTabs
              currentSymbol={symbol}
              currentAssetType={assetType}
              className="h-full min-h-full"
            />
          </div>
          {promptVisible ? (
            <div className="flex min-w-0 w-1/2 max-w-[50%] shrink-0 items-center overflow-hidden">
              <MarketCredentialsPrompt inline />
            </div>
          ) : null}
        </div>
        <div className="relative z-10 flex shrink-0 items-center self-center gap-1.5 bg-[var(--aw-canvas)] pl-1.5">
          <SymbolWorkbenchCapabilityStrip
            layoutMode={layoutPrefs.layoutMode}
            onLayoutModeChange={onLayoutModeChange}
            onOpenShortcuts={() => {
              setSettingsTab("shortcuts");
              setLayoutOpen(true);
            }}
          />
          <GlobalSymbolSearch />
          <button
            type="button"
            title={t("open")}
            aria-label={t("open")}
            aria-haspopup="dialog"
            aria-expanded={layoutOpen}
            onMouseEnter={() => {
              void prefetchSymbolLayoutSettingsModal();
            }}
            onFocus={() => {
              void prefetchSymbolLayoutSettingsModal();
            }}
            onClick={() => {
              setSettingsTab("layout");
              setLayoutOpen(true);
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-none text-[var(--aw-ink-muted-80)] transition hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)]"
          >
            {/* Sliders — distinct from account gear / theme sun. */}
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <line x1="4" y1="21" x2="4" y2="14" />
              <line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" />
              <line x1="20" y1="12" x2="20" y2="3" />
              <line x1="2" y1="14" x2="6" y2="14" />
              <line x1="10" y1="8" x2="14" y2="8" />
              <line x1="18" y1="16" x2="22" y2="16" />
            </svg>
          </button>
          <TopBarActions showMarketStatus={false} showTheme showLanguage />
        </div>
      </div>
      {layoutOpen ? (
        <LazyMergeMessages namespaces={SYMBOL_PAGE_SHORTCUTS_NAMESPACES}>
          <SymbolLayoutSettingsModal
            open={layoutOpen}
            onClose={() => setLayoutOpen(false)}
            prefs={layoutPrefs}
            onLayoutModeChange={onLayoutModeChange}
            onModuleChange={onModuleChange}
            onReset={onResetLayout}
            initialTab={settingsTab}
          />
        </LazyMergeMessages>
      ) : null}
    </>
  );
}
