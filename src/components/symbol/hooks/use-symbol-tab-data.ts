"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import type { EarningsMetric } from "@/components/market/earnings-panel";
import type { SymbolTab } from "@/components/symbol/tabs/symbol-tabs-panel";
import {
  INITIAL_SYMBOL_TAB_DATA,
  TAB_LOADING,
  symbolTabDataReducer,
  type CompanyCachePayload,
  type EarningsCachePayload,
  type NewsCachePayload,
  type PressCachePayload,
} from "@/components/symbol/hooks/use-symbol-tab-data-state";
import {
  hydrateSymbolTabCaches,
  scheduleIdle,
} from "@/components/symbol/hooks/use-symbol-tab-data-hydrate";
import {
  SYMBOL_JSON_TTL,
  companyCacheKey,
  earningsCacheKey,
  earningsMetricsCacheKey,
  newsCacheKey,
  peekJsonCache,
  pressCacheKey,
  writeJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import type { AssetType } from "@/lib/types";

type Args = {
  symbol: string;
  assetType: AssetType;
  isIndex: boolean;
  locale: string;
  tab: SymbolTab;
  /** When true (e.g. side rail open), idle-prefetch metrics-only for rail stats. */
  prefetchEarnings?: boolean;
  /** Idle-load news without flipping page tab (stack bottom default). */
  prefetchNews?: boolean;
  /** Idle-load press after news settle (stack, single request). */
  prefetchPress?: boolean;
};

export function useSymbolTabData({
  symbol,
  assetType,
  isIndex,
  locale,
  tab,
  prefetchEarnings = false,
  prefetchNews = false,
  prefetchPress = false,
}: Args) {
  const [data, dispatch] = useReducer(
    symbolTabDataReducer,
    INITIAL_SYMBOL_TAB_DATA,
  );
  const earningsLoadedRef = useRef(false);
  const companyLoadedRef = useRef(false);
  const newsLoadedRef = useRef(false);
  const pressLoadedRef = useRef(false);
  const commentsLoadedRef = useRef(false);
  /** After IDB hydrate, allow one silent network revalidate. */
  const fundamentalsRevalidateRef = useRef(false);
  const newsRevalidateRef = useRef(false);
  const pressRevalidateRef = useRef(false);
  const identity = `${assetType}:${symbol}`;
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const isCurrentIdentity = useCallback(
    (requestIdentity: string) => identityRef.current === requestIdentity,
    [],
  );

  const loadEarningsMetrics = useCallback(async () => {
    if (isIndex || (assetType !== "stock" && assetType !== "hk")) {
      dispatch({ type: "set-earnings-metrics", metrics: [] });
      return;
    }
    // Full fundamentals already loaded — don't re-hit with lite scope.
    if (earningsLoadedRef.current) return;
    const requestIdentity = identity;
    const metricsKey = earningsMetricsCacheKey(assetType, symbol);
    const cached = peekJsonCache<EarningsMetric[]>(
      metricsKey,
      SYMBOL_JSON_TTL.earningsMetrics,
    );
    if (cached?.length) {
      dispatch({ type: "set-earnings-metrics", metrics: cached });
      return;
    }
    try {
      const res = await fetch(
        `/api/earnings?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&scope=metrics`,
      );
      const result = await res.json();
      if (!res.ok || !isCurrentIdentity(requestIdentity)) return;
      const metrics = result.metrics ?? [];
      dispatch({ type: "set-earnings-metrics", metrics });
      if (metrics.length) {
        void writeJsonCache(metricsKey, metrics);
      }
    } catch {
      // Earnings are optional for the quote panel.
    }
  }, [assetType, identity, isCurrentIdentity, isIndex, symbol]);

  const loadTab = useCallback(
    async (overrideTab?: SymbolTab, opts?: { silent?: boolean }) => {
      const activeTab = overrideTab ?? tab;
      const requestIdentity = identity;
      dispatch({ type: "reset-degraded" });
      const fundamentalsCached =
        activeTab === "fundamentals" &&
        earningsLoadedRef.current &&
        companyLoadedRef.current;
      const newsCached = activeTab === "news" && newsLoadedRef.current;
      const pressCached = activeTab === "press" && pressLoadedRef.current;
      const showLoading =
        !opts?.silent &&
        TAB_LOADING.has(activeTab) &&
        !fundamentalsCached &&
        !newsCached &&
        !pressCached;
      if (showLoading) dispatch({ type: "set-tab-loading", value: true });
      try {
        if (activeTab === "news") {
          if (newsCached) {
            if (!newsRevalidateRef.current) return;
            newsRevalidateRef.current = false;
          }
          try {
            const res = await fetch(
              `/api/news?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}&limit=24`,
            );
            const result = await res.json();
            if (!isCurrentIdentity(requestIdentity)) return;
            const news = result.news ?? [];
            const degraded = !res.ok || Boolean(result.degraded);
            dispatch({ type: "set-news", news, degraded });
            newsLoadedRef.current = true;
            if (news.length) {
              const payload: NewsCachePayload = { news, degraded };
              void writeJsonCache(
                newsCacheKey(assetType, symbol, locale),
                payload,
              );
            }
          } catch {
            if (!isCurrentIdentity(requestIdentity)) return;
            dispatch({ type: "set-news", news: [], degraded: true });
            newsLoadedRef.current = true;
          }
        } else if (activeTab === "fundamentals") {
          if (assetType === "crypto" || isIndex) {
            dispatch({
              type: "set-earnings",
              earnings: [],
              upcoming: [],
              recent: [],
              metrics: [],
              statement: null,
              balance: null,
              cashflow: null,
              degraded: false,
            });
            dispatch({
              type: "set-company",
              company: null,
              officers: [],
              degraded: false,
            });
            return;
          }
          if (fundamentalsCached) {
            if (!fundamentalsRevalidateRef.current) return;
            fundamentalsRevalidateRef.current = false;
            earningsLoadedRef.current = false;
            companyLoadedRef.current = false;
          }

          const needEarnings = !earningsLoadedRef.current;
          const needCompany = !companyLoadedRef.current;
          const tasks: Promise<void>[] = [];
          if (needEarnings) {
            tasks.push(
              (async () => {
                const res = await fetch(
                  `/api/earnings?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
                );
                const result = await res.json();
                if (!isCurrentIdentity(requestIdentity)) return;
                const payload: EarningsCachePayload = {
                  surprises: result.surprises ?? result.earnings ?? [],
                  upcoming: result.calendar?.upcoming ?? [],
                  recent: result.calendar?.recent ?? [],
                  metrics: result.metrics ?? [],
                  statement: result.statement ?? null,
                  balance: result.balance ?? null,
                  cashflow: result.cashflow ?? null,
                  degraded: Boolean(result.degraded),
                };
                dispatch({
                  type: "set-earnings",
                  earnings: payload.surprises,
                  upcoming: payload.upcoming,
                  recent: payload.recent,
                  metrics: payload.metrics,
                  statement: payload.statement,
                  balance: payload.balance,
                  cashflow: payload.cashflow,
                  degraded: Boolean(payload.degraded),
                });
                earningsLoadedRef.current = true;
                void writeJsonCache(
                  earningsCacheKey(assetType, symbol),
                  payload,
                );
              })(),
            );
          }
          if (needCompany) {
            tasks.push(
              (async () => {
                try {
                  const res = await fetch(
                    `/api/company?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}`,
                  );
                  const result = await res.json();
                  if (!isCurrentIdentity(requestIdentity)) return;
                  const payload: CompanyCachePayload = {
                    profile: result.profile ?? null,
                    officers: result.officers ?? [],
                    degraded: !res.ok || Boolean(result.degraded),
                  };
                  dispatch({
                    type: "set-company",
                    company: payload.profile,
                    officers: payload.officers,
                    degraded: Boolean(payload.degraded),
                  });
                  if (payload.profile || payload.officers.length) {
                    void writeJsonCache(
                      companyCacheKey(assetType, symbol, locale),
                      payload,
                    );
                  }
                } catch {
                  if (!isCurrentIdentity(requestIdentity)) return;
                  dispatch({
                    type: "set-company",
                    company: null,
                    officers: [],
                    degraded: true,
                  });
                } finally {
                  if (isCurrentIdentity(requestIdentity)) {
                    companyLoadedRef.current = true;
                  }
                }
              })(),
            );
          }
          if (needEarnings || needCompany) {
            dispatch({ type: "set-earnings-loading", value: true });
          }
          try {
            await Promise.all(tasks);
          } finally {
            if (
              (needEarnings || needCompany) &&
              isCurrentIdentity(requestIdentity)
            ) {
              dispatch({ type: "set-earnings-loading", value: false });
            }
          }
        } else if (activeTab === "press") {
          if (assetType === "crypto" || isIndex) {
            dispatch({ type: "set-press", press: [], degraded: false });
            pressLoadedRef.current = true;
            return;
          }
          if (pressCached) {
            if (!pressRevalidateRef.current) return;
            pressRevalidateRef.current = false;
          }
          try {
            const res = await fetch(
              `/api/press?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}&limit=24`,
            );
            const result = await res.json();
            if (!isCurrentIdentity(requestIdentity)) return;
            const press = result.press ?? [];
            const degraded = Boolean(result.degraded);
            dispatch({ type: "set-press", press, degraded });
            pressLoadedRef.current = true;
            if (press.length) {
              const payload: PressCachePayload = { press, degraded };
              void writeJsonCache(
                pressCacheKey(assetType, symbol, locale),
                payload,
              );
            }
          } catch {
            if (!isCurrentIdentity(requestIdentity)) return;
            dispatch({ type: "set-press", press: [], degraded: true });
            pressLoadedRef.current = true;
          }
        } else if (activeTab === "comments") {
          try {
            const res = await fetch(
              `/api/comments?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
            );
            const result = await res.json();
            if (!isCurrentIdentity(requestIdentity)) return;
            dispatch({ type: "set-comments", comments: result.comments ?? [] });
            commentsLoadedRef.current = true;
          } catch {
            if (!isCurrentIdentity(requestIdentity)) return;
            dispatch({ type: "set-comments", comments: [] });
            commentsLoadedRef.current = true;
          }
        }
      } finally {
        if (showLoading && isCurrentIdentity(requestIdentity)) {
          dispatch({ type: "set-tab-loading", value: false });
        }
      }
    },
    [assetType, identity, isCurrentIdentity, isIndex, locale, symbol, tab],
  );

  useEffect(() => {
    dispatch({ type: "reset" });
    earningsLoadedRef.current = false;
    companyLoadedRef.current = false;
    newsLoadedRef.current = false;
    pressLoadedRef.current = false;
    commentsLoadedRef.current = false;
    fundamentalsRevalidateRef.current = false;
    newsRevalidateRef.current = false;
    pressRevalidateRef.current = false;

    if (isIndex || assetType === "crypto") return;

    let cancelled = false;
    const requestIdentity = identity;
    void hydrateSymbolTabCaches({
      assetType,
      symbol,
      locale,
      requestIdentity,
      isCurrentIdentity,
      dispatch,
      cancelled: () => cancelled,
      refs: {
        companyLoadedRef,
        earningsLoadedRef,
        newsLoadedRef,
        pressLoadedRef,
        fundamentalsRevalidateRef,
        newsRevalidateRef,
        pressRevalidateRef,
      },
    });

    return () => {
      cancelled = true;
    };
  }, [assetType, identity, isCurrentIdentity, isIndex, locale, symbol]);

  useEffect(() => {
    if (!prefetchEarnings) return;
    let cancelled = false;
    const cancelIdle = scheduleIdle(() => {
      if (!cancelled) void loadEarningsMetrics();
    }, 4500);
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [loadEarningsMetrics, prefetchEarnings]);

  useEffect(() => {
    if (!prefetchNews) return;
    if (newsLoadedRef.current && !newsRevalidateRef.current) return;
    let cancelled = false;
    const cancelIdle = scheduleIdle(() => {
      if (cancelled) return;
      if (newsLoadedRef.current && !newsRevalidateRef.current) return;
      void loadTab("news", { silent: true });
    }, 2800);
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [loadTab, prefetchNews]);

  useEffect(() => {
    if (!prefetchPress) return;
    if (assetType === "crypto" || isIndex || assetType === "hk") return;
    if (pressLoadedRef.current && !pressRevalidateRef.current) return;
    let cancelled = false;
    const cancelIdle = scheduleIdle(() => {
      if (cancelled) return;
      if (pressLoadedRef.current && !pressRevalidateRef.current) return;
      void loadTab("press", { silent: true });
    }, 4000);
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [assetType, isIndex, loadTab, prefetchPress]);

  useEffect(() => {
    if (tab !== "sentiment") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/sentiment?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
        );
        const result = await res.json();
        if (!cancelled) {
          dispatch({
            type: "set-sentiment",
            sentiment: result.sentiment ?? null,
          });
        }
      } catch {
        if (!cancelled) dispatch({ type: "set-sentiment", sentiment: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [assetType, symbol, tab]);

  useEffect(() => {
    if (!TAB_LOADING.has(tab)) return;
    if (tab === "comments" && commentsLoadedRef.current) return;
    if (
      tab === "news" &&
      newsLoadedRef.current &&
      !newsRevalidateRef.current
    ) {
      return;
    }
    if (
      tab === "press" &&
      pressLoadedRef.current &&
      !pressRevalidateRef.current
    ) {
      return;
    }
    if (
      tab === "fundamentals" &&
      earningsLoadedRef.current &&
      companyLoadedRef.current &&
      !fundamentalsRevalidateRef.current
    ) {
      return;
    }
    void loadTab();
  }, [loadTab, tab]);

  return { ...data, loadTab };
}
