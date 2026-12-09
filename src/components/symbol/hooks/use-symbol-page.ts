"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useLocale, useTranslations } from "next-intl";
import { type IndicatorFlags } from "@/components/charts/candle-chart";
import { useSymbolCandles } from "@/components/symbol/hooks/use-symbol-candles";
import {
  buildSymbolTabs,
  fallbackSymbolTab,
} from "@/components/symbol/tabs/build-symbol-tabs";
import { useSymbolPageMutations } from "@/components/symbol/hooks/use-symbol-page-mutations";
import { useSymbolTabData } from "@/components/symbol/hooks/use-symbol-tab-data";
import type { ToastTone } from "@/components/ui/top-toast";
import { useCreateAlert } from "@/hooks/query/use-alerts";
import {
  useCreateComment,
  useDeleteComment,
} from "@/hooks/query/use-comments";
import {
  useAddWatchlistItem,
  useRemoveWatchlistItem,
  useWatchlist,
} from "@/hooks/query/use-watchlist";
import {
  DEFAULT_INDICATOR_FLAGS,
  readChartUiSettings,
  writeChartUiSettings,
  type ChartPriceAdjust,
} from "@/components/charts/candle-chart-settings";
import {
  notifyChartSettingsChanged,
  subscribeChartSettingsChanged,
} from "@/components/charts/chart-settings-events";
import { useDeferredReady } from "@/hooks/use-deferred-ready";
import { useSymbolWorkbenchStore } from "@/stores/symbol-workbench-store";
import {
  patchSymbolViewPrefs,
  resolveInitialResolution,
} from "@/lib/symbol/symbol-view-prefs";
import type {
  AssetType,
  CandleResolution,
  OhlcvBar,
  Quote,
} from "@/lib/types";

/**
 * Symbol workbench shell state (tabs, candles, alerts form, comments).
 * Live quote ticks live in {@link useSymbolQuoteFeed} / quote islands so this
 * hook does not re-render the page on every price update.
 */
export function useSymbolPage(
  symbol: string,
  assetType: AssetType,
  isIndex: boolean,
  initialQuote: Quote | null = null,
  opts?: {
    prefetchEarnings?: boolean;
    prefetchNews?: boolean;
    prefetchPress?: boolean;
    initialBars?: OhlcvBar[] | null;
    isDesktop?: boolean;
  },
) {
  const prefetchEarnings = opts?.prefetchEarnings ?? false;
  const prefetchNews = opts?.prefetchNews ?? false;
  const prefetchPress = opts?.prefetchPress ?? false;
  const isDesktop = opts?.isDesktop ?? false;
  const locale = useLocale();
  const t = useTranslations("symbol");
  const tCommon = useTranslations("common");
  const tComments = useTranslations("comments");
  const tAlerts = useTranslations("alerts");
  const tEarnings = useTranslations("earnings");
  const tab = useSymbolWorkbenchStore((state) =>
    state.identity.symbol === symbol && state.identity.assetType === assetType
      ? state.tab
      : "chart",
  );
  const setTab = useSymbolWorkbenchStore((state) => state.setTab);
  const { data: session } = useSession();

  const [resolution, setResolution] = useState<CandleResolution>("D");
  const [flags, setFlagsState] = useState<IndicatorFlags>(
    () => readChartUiSettings().indicators ?? { ...DEFAULT_INDICATOR_FLAGS },
  );
  const setFlags = useCallback(
    (next: IndicatorFlags | ((prev: IndicatorFlags) => IndicatorFlags)) => {
      setFlagsState((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        writeChartUiSettings({
          ...readChartUiSettings(),
          indicators: resolved,
        });
        queueMicrotask(() => notifyChartSettingsChanged());
        return resolved;
      });
    },
    [],
  );
  const [includeExtendedHours, setIncludeExtendedHoursState] = useState(
    () => readChartUiSettings().includeExtendedHours,
  );
  const setIncludeExtendedHours = useCallback((next: boolean) => {
    setIncludeExtendedHoursState(next);
    writeChartUiSettings({
      ...readChartUiSettings(),
      includeExtendedHours: next,
    });
  }, []);
  const [priceAdjust, setPriceAdjustState] = useState(
    () => readChartUiSettings().priceAdjust,
  );
  const setPriceAdjust = useCallback((next: ChartPriceAdjust) => {
    setPriceAdjustState(next);
    writeChartUiSettings({
      ...readChartUiSettings(),
      priceAdjust: next,
    });
  }, []);

  useEffect(() => {
    return subscribeChartSettingsChanged(() => {
      const s = readChartUiSettings();
      setFlagsState(s.indicators);
      setIncludeExtendedHoursState(s.includeExtendedHours);
      setPriceAdjustState(s.priceAdjust);
    });
  }, []);
  const candles = useSymbolCandles(symbol, assetType, resolution, {
    initialBars: opts?.initialBars,
    includeExtendedHours:
      assetType === "stock" ? includeExtendedHours : false,
    adjust: priceAdjust,
  });
  const tabData = useSymbolTabData({
    symbol,
    assetType,
    isIndex,
    locale,
    tab,
    prefetchEarnings,
    prefetchNews,
    prefetchPress,
  });
  const [commentText, setCommentText] = useState("");
  const [alertPrice, setAlertPrice] = useState("");
  const [alertCondition, setAlertCondition] = useState<"gte" | "lte">("gte");
  const [alertFrequency, setAlertFrequency] = useState<
    "once" | "daily" | "always"
  >("always");
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [alertBusy, setAlertBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [watchBusy, setWatchBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>("neutral");
  const [toastKey, setToastKey] = useState(0);

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    setToastMsg(message);
    setToastTone(tone);
    setToastKey((k) => k + 1);
  }, []);
  const clearToast = useCallback(() => setToastMsg(null), []);

  // H5: defer membership fetch so /api/watchlist does not race quote+candles.
  // Desktop: useDeferredReady(..., false) is immediately true.
  const watchlistReady = useDeferredReady(2200, !isDesktop);
  const watchlist = useWatchlist({
    enabled: Boolean(session?.user) && (isDesktop || watchlistReady),
  });
  const inWatchlist = useMemo(
    () =>
      (watchlist.data?.items ?? []).some(
        (i) => i.symbol === symbol && i.assetType === assetType,
      ),
    [watchlist.data, symbol, assetType],
  );

  const createAlertMut = useCreateAlert();
  const addWatch = useAddWatchlistItem();
  const removeWatch = useRemoveWatchlistItem();
  const createCommentMut = useCreateComment();
  const deleteCommentMut = useDeleteComment();

  useEffect(() => {
    setAlertPrice(
      initialQuote?.price ? String(Number(initialQuote.price.toFixed(4))) : "",
    );
    setAlertMsg(null);
    // Desktop-only legacy reset. This effect re-runs whenever `initialQuote`'s
    // identity changes — notably when navigating back to the same symbol from
    // another page. On H5, resetting `tab` alone desyncs it from `mobileSegment`
    // (which drives the top-tab highlight): you'd see "新闻" highlighted while
    // the chart renders. H5 identity switches are already reset (both `tab` and
    // `mobileSegment`) by resetForIdentity in symbol-page-client.
    if (isDesktop) setTab("chart");
  }, [symbol, assetType, initialQuote, isDesktop, setTab]);

  const tabs = useMemo(
    () => buildSymbolTabs(t, assetType, isIndex),
    [t, assetType, isIndex],
  );

  useEffect(() => {
    const next = fallbackSymbolTab(tabs, tab);
    if (next !== tab) setTab(next);
  }, [assetType, isIndex, setTab, tab, tabs]);

  const { postComment, deleteComment, createAlert, toggleWatchlist } =
    useSymbolPageMutations({
      session: session ?? null,
      symbol,
      assetType,
      commentText,
      commentBusy,
      setCommentBusy,
      setCommentText,
      alertPrice,
      alertCondition,
      alertFrequency,
      alertBusy,
      setAlertBusy,
      setAlertMsg,
      setAlertPrice,
      inWatchlist,
      setWatchBusy,
      loadTab: tabData.loadTab,
      tCommon,
      showToast,
      createAlertMut,
      addWatch,
      removeWatch,
      createCommentMut,
      deleteCommentMut,
    });

  return {
    session,
    t,
    tCommon,
    tComments,
    tAlerts,
    tEarnings,
    toastMsg,
    toastTone,
    toastKey,
    clearToast,
    bars: candles.bars,
    resolution,
    setResolution,
    includeExtendedHours,
    setIncludeExtendedHours,
    priceAdjust,
    setPriceAdjust,
    flags,
    setFlags,
    tab,
    setTab,
    tabs,
    news: tabData.news,
    earnings: tabData.earnings,
    earningsUpcoming: tabData.earningsUpcoming,
    earningsRecent: tabData.earningsRecent,
    earningsMetrics: tabData.earningsMetrics,
    earningsStatement: tabData.earningsStatement,
    earningsBalance: tabData.earningsBalance,
    earningsCashflow: tabData.earningsCashflow,
    earningsLoading: tabData.earningsLoading,
    press: tabData.press,
    comments: tabData.comments,
    commentText,
    setCommentText,
    company: tabData.company,
    officers: tabData.officers,
    tabLoading: tabData.tabLoading,
    newsReady: tabData.newsReady,
    pressReady: tabData.pressReady,
    commentsReady: tabData.commentsReady,
    sentiment: tabData.sentiment,
    loadingChart: candles.loadingChart,
    loadingMoreCandles: candles.loadingMoreCandles,
    hasMoreCandles: candles.hasMoreCandles,
    loadMoreCandles: candles.loadMoreCandles,
    candlesError: candles.candlesError,
    candlesErrorKind: candles.candlesErrorKind,
    candlesUpdatedAt: candles.candlesUpdatedAt,
    alertPrice,
    setAlertPrice,
    alertCondition,
    setAlertCondition,
    alertFrequency,
    setAlertFrequency,
    alertMsg,
    alertBusy,
    commentBusy,
    degraded: tabData.degraded,
    inWatchlist,
    watchBusy,
    postComment,
    deleteComment,
    createAlert,
    refetchCandles: candles.refetchCandles,
    toggleWatchlist,
  };
}
