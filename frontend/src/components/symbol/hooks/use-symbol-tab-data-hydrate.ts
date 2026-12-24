import type { Dispatch, MutableRefObject } from "react";
import type {
  CompanyCachePayload,
  EarningsCachePayload,
  NewsCachePayload,
  PressCachePayload,
  SymbolTabDataAction,
} from "@/components/symbol/hooks/use-symbol-tab-data-state";
import {
  SYMBOL_JSON_TTL,
  companyCacheKey,
  earningsCacheKey,
  newsCacheKey,
  pressCacheKey,
  readJsonCache,
} from "@/lib/symbol/symbol-json-cache";
import type { AssetType } from "@/lib/types";

export function scheduleIdle(run: () => void, timeout: number): () => void {
  let idleId: number | undefined;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    idleId = window.requestIdleCallback(run, { timeout });
  } else {
    timeoutId = setTimeout(run, Math.min(timeout, 2200));
  }
  return () => {
    if (idleId != null && "cancelIdleCallback" in window) {
      window.cancelIdleCallback(idleId);
    }
    if (timeoutId != null) clearTimeout(timeoutId);
  };
}

type HydrateRefs = {
  companyLoadedRef: MutableRefObject<boolean>;
  earningsLoadedRef: MutableRefObject<boolean>;
  newsLoadedRef: MutableRefObject<boolean>;
  pressLoadedRef: MutableRefObject<boolean>;
  fundamentalsRevalidateRef: MutableRefObject<boolean>;
  newsRevalidateRef: MutableRefObject<boolean>;
  pressRevalidateRef: MutableRefObject<boolean>;
};

/** Read IDB caches into tab state; set revalidate flags when hits exist. */
export async function hydrateSymbolTabCaches(opts: {
  assetType: AssetType;
  symbol: string;
  locale: string;
  requestIdentity: string;
  isCurrentIdentity: (id: string) => boolean;
  dispatch: Dispatch<SymbolTabDataAction>;
  refs: HydrateRefs;
  cancelled: () => boolean;
}): Promise<void> {
  const {
    assetType,
    symbol,
    locale,
    requestIdentity,
    isCurrentIdentity,
    dispatch,
    refs,
    cancelled,
  } = opts;

  // Chart-critical first: company + earnings. News/press wait for idle.
  const [companyHit, earningsHit] = await Promise.all([
    readJsonCache<CompanyCachePayload>(
      companyCacheKey(assetType, symbol, locale),
      SYMBOL_JSON_TTL.company,
    ),
    readJsonCache<EarningsCachePayload>(
      earningsCacheKey(assetType, symbol),
      SYMBOL_JSON_TTL.earnings,
    ),
  ]);

  if (cancelled() || !isCurrentIdentity(requestIdentity)) return;

  if (companyHit?.profile || companyHit?.officers?.length) {
    dispatch({
      type: "set-company",
      company: companyHit.profile ?? null,
      officers: companyHit.officers ?? [],
      degraded: Boolean(companyHit.degraded),
    });
    refs.companyLoadedRef.current = true;
  }
  if (earningsHit) {
    dispatch({
      type: "set-earnings",
      earnings: earningsHit.surprises ?? [],
      upcoming: earningsHit.upcoming ?? [],
      recent: earningsHit.recent ?? [],
      metrics: earningsHit.metrics ?? [],
      statement: earningsHit.statement ?? null,
      balance: earningsHit.balance ?? null,
      cashflow: earningsHit.cashflow ?? null,
      degraded: Boolean(earningsHit.degraded),
    });
    refs.earningsLoadedRef.current = true;
  }
  if (refs.companyLoadedRef.current || refs.earningsLoadedRef.current) {
    refs.fundamentalsRevalidateRef.current = true;
  }

  // News/press are not chart-critical — hydrate after idle so open stays snappy.
  await new Promise<void>((resolve) => {
    scheduleIdle(() => resolve(), 1800);
  });

  if (cancelled() || !isCurrentIdentity(requestIdentity)) return;

  const [newsHit, pressHit] = await Promise.all([
    readJsonCache<NewsCachePayload>(
      newsCacheKey(assetType, symbol, locale),
      SYMBOL_JSON_TTL.news,
    ),
    readJsonCache<PressCachePayload>(
      pressCacheKey(assetType, symbol, locale),
      SYMBOL_JSON_TTL.press,
    ),
  ]);

  if (cancelled() || !isCurrentIdentity(requestIdentity)) return;

  if (newsHit?.news?.length) {
    dispatch({
      type: "set-news",
      news: newsHit.news,
      degraded: Boolean(newsHit.degraded),
    });
    refs.newsLoadedRef.current = true;
    refs.newsRevalidateRef.current = true;
  }
  if (pressHit?.press?.length) {
    dispatch({
      type: "set-press",
      press: pressHit.press,
      degraded: Boolean(pressHit.degraded),
    });
    refs.pressLoadedRef.current = true;
    refs.pressRevalidateRef.current = true;
  }
}
