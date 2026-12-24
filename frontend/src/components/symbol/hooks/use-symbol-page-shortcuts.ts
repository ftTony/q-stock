"use client";

import { useRouter } from "@/i18n/routing";
import { useSymbolShortcuts } from "@/hooks/use-symbol-shortcuts";
import {
  prefetchCustomIndicatorEditorDock,
  prefetchDrawingToolsAndChrome,
  prefetchIndicatorLibraryPanel,
  prefetchSymbolDockScreenerPanel,
  prefetchSymbolShortcutsHelp,
} from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { emitSymbolShortcut } from "@/lib/shortcuts/bus";
import { readChartUiSettings } from "@/components/charts/candle-chart-settings";
import { toggleIndicatorLibrary as requestToggleIndicatorLibrary } from "@/components/symbol/tutorial/symbol-tutorial-bus";
import {
  createLocalUserChartIndicator,
  listUserChartIndicators,
  schedulePushDirtyUserChartIndicators,
} from "@/components/charts/indicators/chart-user-indicator-store";
import { notifyUserIndicatorsChanged } from "@/components/charts/indicators/chart-user-indicator-register";
import { stackBottomTabsForAsset } from "@/components/symbol/page/symbol-stack-bottom-tabs";
import {
  adjacentRecentSymbol,
  listRecentSymbols,
} from "@/lib/symbol/recent-symbols";
import { useCustomIndicatorEditorStore } from "@/stores/custom-indicator-editor-store";
import type { AssetType, CandleResolution } from "@/lib/types";
import type { StackBottomTab } from "@/components/symbol/page/symbol-stack-bottom-tabs";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-types";

type PanelTab = "chart" | "derivatives" | "fundamentals";

type Args = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  isDesktop: boolean;
  isStack: boolean;
  tabs: ReadonlyArray<{ id: string }>;
  setTab: (tab: SymbolTab) => void;
  setResolution: (r: CandleResolution) => void;
  setStackTab: (id: StackBottomTab) => void;
  setLayoutMode: (mode: "side" | "stack") => void;
  setShortcutsHelpOpen: (open: boolean) => void;
  openPlan: () => void;
  openOrderTicket: () => void;
  openReview: () => void;
  closeDock: () => void;
  /** Open/toggle the screener dock (mirrors the side rail's filter icon). */
  openScreener: () => void;
  setAiOpen: (open: boolean) => void;
  setWatchOpen: (next: boolean | ((v: boolean) => boolean)) => void;
  setRailOpen: (next: boolean | ((v: boolean) => boolean)) => void;
};

/** Wires workbench keyboard shortcuts (desktop recent-tab cycle included). */
export function useSymbolPageShortcuts(args: Args) {
  const router = useRouter();
  const {
    symbol,
    assetType,
    isIndex,
    isDesktop,
    isStack,
    tabs,
    setTab,
    setResolution,
    setStackTab,
    setLayoutMode,
    setShortcutsHelpOpen,
    openPlan,
    openOrderTicket,
    openReview,
    closeDock,
    openScreener,
    setAiOpen,
    setWatchOpen,
    setRailOpen,
  } = args;

  useSymbolShortcuts(true, {
    help: () => {
      void prefetchSymbolShortcutsHelp();
      setShortcutsHelpOpen(true);
    },

    openPlan,
    openTrade: openOrderTicket,
    openReview: () => openReview(),
    openAi: () => {
      if (isStack) {
        setStackTab("ai");
        closeDock();
        return;
      }
      setAiOpen(true);
    },
    // The rail (and its screener icon) only exists in the desktop side layout;
    // leave the chord unhandled in stack layout so it is not swallowed.
    openScreener: isStack
      ? undefined
      : () => {
          void prefetchSymbolDockScreenerPanel();
          openScreener();
        },
    toggleWatchlist: () => {
      if (isDesktop) setWatchOpen((v) => !v);
    },
    toggleRail: () => {
      if (isDesktop) setRailOpen((v) => !v);
    },
    strategyPick: () => {
      openOrderTicket();
      window.setTimeout(() => emitSymbolShortcut("strategyPick"), 0);
    },
    setPanelTab: isStack
      ? undefined
      : (tab: PanelTab) => {
          if (!tabs.some((x) => x.id === tab)) return false;
          setAiOpen(false);
          closeDock();
          setTab(tab);
          return true;
        },
    setStackBottomTabAt: isStack
      ? (index) => {
          const items = stackBottomTabsForAsset(assetType, isIndex);
          const item = items[index];
          if (!item) return false;
          setStackTab(item.id);
          return true;
        }
      : undefined,
    toggleStackBottom: isStack
      ? () => emitSymbolShortcut("toggleStackBottom")
      : undefined,
    toggleScriptEditor: isDesktop
      ? () => {
          const editor = useCustomIndicatorEditorStore.getState();
          if (editor.open) {
            editor.closeEditor();
            return;
          }
          void prefetchCustomIndicatorEditorDock();
          let id = listUserChartIndicators()[0]?.id;
          if (!id) {
            try {
              id = createLocalUserChartIndicator().id;
              schedulePushDirtyUserChartIndicators();
              notifyUserIndicatorsChanged();
            } catch {
              return;
            }
          }
          editor.openEditor({ scriptId: id });
          if (isStack) setStackTab("script");
        }
      : undefined,
    toggleLayoutMode: isDesktop
      ? () => setLayoutMode(isStack ? "side" : "stack")
      : undefined,
    recentPrev: isDesktop
      ? () => {
          const next = adjacentRecentSymbol(
            listRecentSymbols(),
            { symbol, assetType },
            -1,
          );
          if (!next) return false;
          router.push(
            `/symbol/${next.assetType}/${encodeURIComponent(next.symbol)}`,
          );
          return true;
        }
      : undefined,
    recentNext: isDesktop
      ? () => {
          const next = adjacentRecentSymbol(
            listRecentSymbols(),
            { symbol, assetType },
            1,
          );
          if (!next) return false;
          router.push(
            `/symbol/${next.assetType}/${encodeURIComponent(next.symbol)}`,
          );
          return true;
        }
      : undefined,
    setResolution,
    chartSettings: () => emitSymbolShortcut("openChartWorkbenchSettings"),
    clearDrawings: () => emitSymbolShortcut("clearDrawings"),
    toggleDrawingTools: () => {
      if (!readChartUiSettings().showDrawingTools) {
        void prefetchDrawingToolsAndChrome();
      }
      emitSymbolShortcut("toggleDrawingTools");
    },
    toggleIndicatorLibrary: () => {
      void prefetchIndicatorLibraryPanel();
      requestToggleIndicatorLibrary();
    },

    toggleFullscreen: () => emitSymbolShortcut("toggleFullscreen"),
    screenshot: () => emitSymbolShortcut("screenshot"),
    alert: () => emitSymbolShortcut("alert"),
  });
}
