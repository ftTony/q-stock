"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { TopBarActions } from "@/components/layout/topbar-actions";
import { GlobalSymbolSearch } from "@/components/layout/global-symbol-search";
import { MarketCredentialsPrompt } from "@/components/settings/market-credentials-prompt";
import { SymbolLayoutSettingsModal } from "@/components/symbol/page/symbol-layout-settings-modal";
import { subscribeSymbolShortcut } from "@/lib/shortcuts/bus";
import type {
  LayoutMode,
  LayoutModuleKey,
  SymbolLayoutPrefs,
} from "@/components/symbol/hooks/use-symbol-layout-prefs";

type Props = {
  layoutPrefs: SymbolLayoutPrefs;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onModuleChange: (key: LayoutModuleKey, value: boolean) => void;
  onResetLayout: () => void;
};

/**
 * Desktop-only chrome above the quote bar.
 * Sits beside the watchlist head so Logo | 自选 | indices share one hairline.
 */
export function SymbolWorkbenchTopbar({
  layoutPrefs,
  onLayoutModeChange,
  onModuleChange,
  onResetLayout,
}: Props) {
  const t = useTranslations("symbolLayout");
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
      if (cmd === "openChartWorkbenchSettings") {
        setSettingsTab("chart");
        setLayoutOpen(true);
      }
    });
  }, []);

  return (
    <>
      <div className="aw-workbench-topbar box-border hidden h-[var(--wb-topbar-h,40px)] max-h-[var(--wb-topbar-h,40px)] min-h-[var(--wb-topbar-h,40px)] shrink-0 items-center gap-2 overflow-hidden bg-[var(--aw-canvas)] px-2 lg:flex">
        <div className="shrink-0">
          <GlobalSymbolSearch />
        </div>
        {/* Credentials marquee fills mid strip; indices live in the status footer. */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <MarketCredentialsPrompt inline />
        </div>
        <div className="relative z-10 flex shrink-0 items-center gap-1.5 bg-[var(--aw-canvas)] pl-1.5">
          <button
            type="button"
            title={t("open")}
            aria-label={t("open")}
            aria-haspopup="dialog"
            aria-expanded={layoutOpen}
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
      <SymbolLayoutSettingsModal
        open={layoutOpen}
        onClose={() => setLayoutOpen(false)}
        prefs={layoutPrefs}
        onLayoutModeChange={onLayoutModeChange}
        onModuleChange={onModuleChange}
        onReset={onResetLayout}
        initialTab={settingsTab}
      />
    </>
  );
}
