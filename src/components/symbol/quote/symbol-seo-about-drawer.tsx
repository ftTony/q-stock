"use client";

import { useState, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { SymbolRelatedLinksClient } from "@/components/symbol/quote/symbol-related-links-client";
import { SymbolSeoAboutBody } from "@/components/symbol/quote/symbol-seo-about-body";
import { SymbolSeoAboutShortcuts } from "@/components/symbol/quote/symbol-seo-about-shortcuts";
import { SymbolChartToolsHelp } from "@/components/symbol/page/symbol-chart-tools-help";
import { getTutorialUi } from "@/components/symbol/tutorial/symbol-tutorial-model";
import type {
  TutorialAction,
  TutorialResume,
} from "@/components/symbol/tutorial/symbol-tutorial-model";
import { SymbolTutorialPanel } from "@/components/symbol/tutorial/symbol-tutorial-panel";
import { SideDrawer } from "@/components/ui/side-drawer";
import type { SymbolSeoCopy } from "@/lib/seo/symbol-metadata";
import type { AssetType } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  symbol: string;
  assetType: AssetType;
  copy: SymbolSeoCopy;
  peers: string[];
  edgeOffsetPx?: number;
  topOffsetPx?: number;
  /** Desktop only — H5 has no keyboard shortcuts teaser. */
  showShortcuts?: boolean;
  onOpenShortcutsHelp?: () => void;
  /** Restore point after the spotlight guide returns to the tutorial. */
  resume?: TutorialResume | null;
  /** 「动手试试」— close the drawer and jump into the real feature. */
  onTryLesson?: (action: TutorialAction, resume: TutorialResume) => void;
};

type Tab = "tutorial" | "about";

const TAB_ORDER: readonly Tab[] = ["tutorial", "about"];
const TAB_IDS: Record<Tab, string> = {
  tutorial: "symbol-tutorial-tab-tutorial",
  about: "symbol-tutorial-tab-about",
};
/** One stable panel host so both tabs' aria-controls always resolve. */
const PANEL_ID = "symbol-tutorial-tabpanel";

/** Quote-bar「教程」: tutorial center + legacy per-symbol about copy. */
export function SymbolSeoAboutDrawer({
  open,
  onClose,
  symbol,
  assetType,
  copy,
  peers,
  edgeOffsetPx = 0,
  topOffsetPx = 0,
  showShortcuts = false,
  onOpenShortcutsHelp,
  resume,
  onTryLesson,
}: Props) {
  const t = useTranslations("seo");
  const locale = useLocale();
  const ui = getTutorialUi(locale);
  const [tab, setTab] = useState<Tab>("tutorial");

  /** Roving focus + Arrow/Home/End, same pattern as the quote-bar tabs. */
  function onTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: Tab) {
    const i = TAB_ORDER.indexOf(current);
    let next: Tab | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      next = TAB_ORDER[(i + 1) % TAB_ORDER.length]!;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      next = TAB_ORDER[(i - 1 + TAB_ORDER.length) % TAB_ORDER.length]!;
    } else if (e.key === "Home") {
      next = TAB_ORDER[0]!;
    } else if (e.key === "End") {
      next = TAB_ORDER[TAB_ORDER.length - 1]!;
    }
    if (!next) return;
    e.preventDefault();
    const target: Tab = next;
    setTab(target);
    window.requestAnimationFrame(() => {
      document.getElementById(TAB_IDS[target])?.focus();
    });
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={ui.centerTitle}
      edgeOffsetPx={edgeOffsetPx}
      topOffsetPx={topOffsetPx}
      widthClassName="w-full max-w-[min(100vw,30rem)] sm:max-w-[30rem]"
      className="aw aw-drawer-rail-edge"
    >
      <div className="flex h-full min-h-0 flex-col">
        {/* Filled segment tabs: no hairline and no 2px active mark in this
            drawer. .aw-tablist-quiet scopes the override to this host only —
            the quote-bar and other .aw-tab lists keep their underline.
            Roving focus / aria wiring below is unchanged. */}
        <div className="shrink-0 px-3 pb-1 pt-3">
          <div
            role="tablist"
            aria-label={ui.centerTitle}
            className="aw-tablist-quiet inline-flex items-stretch"
          >
            <button
              type="button"
              role="tab"
              id={TAB_IDS.tutorial}
              aria-controls={PANEL_ID}
              aria-selected={tab === "tutorial"}
              data-active={tab === "tutorial"}
              tabIndex={tab === "tutorial" ? 0 : -1}
              onClick={() => setTab("tutorial")}
              onKeyDown={(e) => onTabKeyDown(e, "tutorial")}
              className="aw-tab"
            >
              {ui.tabTutorial}
            </button>
            <button
              type="button"
              role="tab"
              id={TAB_IDS.about}
              aria-controls={PANEL_ID}
              aria-selected={tab === "about"}
              data-active={tab === "about"}
              tabIndex={tab === "about" ? 0 : -1}
              onClick={() => setTab("about")}
              onKeyDown={(e) => onTabKeyDown(e, "about")}
              className="aw-tab"
            >
              {copy.aboutLabel}
            </button>
          </div>
        </div>

        <div
          id={PANEL_ID}
          role="tabpanel"
          aria-labelledby={TAB_IDS[tab]}
          className="flex min-h-0 flex-1 flex-col"
        >
          {tab === "tutorial" ? (
            <SymbolTutorialPanel
              locale={locale}
              resume={resume}
              onTry={(action, nextResume) =>
                onTryLesson?.(action, nextResume)
              }
            />
          ) : (
            <div className="qt-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              <SymbolSeoAboutBody copy={copy} />
              <SymbolChartToolsHelp compact />
              {peers.length ? (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-[var(--foreground)]/80">
                    {t("relatedSymbols")}
                  </p>
                  <SymbolRelatedLinksClient
                    symbol={symbol}
                    assetType={assetType}
                    peers={peers}
                  />
                </div>
              ) : null}
              {showShortcuts && onOpenShortcutsHelp ? (
                <SymbolSeoAboutShortcuts
                  onOpenFullHelp={() => {
                    onClose();
                    onOpenShortcutsHelp();
                  }}
                />
              ) : null}
            </div>
          )}
        </div>
      </div>
    </SideDrawer>
  );
}
