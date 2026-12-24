"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import { MarketsHeaderToolbar } from "@/components/market/markets-header-toolbar";
import { MarketsKpiStrip } from "@/components/market/markets-kpi-strip";
import { RankBoardPanel } from "@/components/market/rank-board-panel";
import type { RankQuote } from "@/components/market/markets-types";
import { TopToast, type ToastTone } from "@/components/ui/top-toast";
import {
  useAddWatchlistItem,
  useRemoveWatchlistItem,
  useWatchlist,
} from "@/hooks/query/use-watchlist";
import { useAlerts } from "@/hooks/query/use-alerts";
import {
  useMarketBoards,
  useMarketNews,
  useMarketSentiment,
} from "@/hooks/query/use-market";
import { useMobileDeferredReady } from "@/hooks/use-mobile-deferred-ready";
import { useMounted } from "@/hooks/use-mounted";
import type { MarketsFirstScreen } from "@/lib/market/markets-first-screen";
import { formatTime } from "@/lib/format-number";
import type { AssetType } from "@/lib/types";

const IndustryHeatmap = dynamic(
  () =>
    import("@/components/market/industry-heatmap").then((m) => ({
      default: m.IndustryHeatmap,
    })),
  {
    loading: () => (
      <div className="h-[360px] animate-pulse bg-[var(--panel)] lg:h-[440px]" />
    ),
  },
);

const MarketsAsidePanels = dynamic(
  () =>
    import("@/components/market/markets-aside-panels").then((m) => ({
      default: m.MarketsAsidePanels,
    })),
);

const CryptoPopularTable = dynamic(
  () =>
    import("@/components/market/crypto-popular-table").then((m) => ({
      default: m.CryptoPopularTable,
    })),
);

type Tab = AssetType;
type Board = "hot" | "gainers" | "losers";

type Boards = Record<Board, RankQuote[]>;

const EMPTY_BOARDS: Boards = { hot: [], gainers: [], losers: [] };

function boardsHaveData(boards: Boards, assetType: Tab): boolean {
  if (assetType === "crypto") return boards.hot.length > 0;
  return (
    boards.hot.length > 0 ||
    boards.gainers.length > 0 ||
    boards.losers.length > 0
  );
}

export default function MarketsDashboard({
  initialBoards,
  initialList,
}: {
  /** SSR-hydrated boards snapshot (default stock); client refetches after staleTime. */
  initialBoards?: MarketsFirstScreen;
  /** `?list=` from the server page — avoids useSearchParams CSR bailout. */
  initialList?: string;
} = {}) {
  const t = useTranslations("market");
  const tCommon = useTranslations("common");
  const { data: session } = useSession();
  const initialTab: Tab =
    initialList === "crypto"
      ? "crypto"
      : initialList === "hk"
        ? "hk"
        : initialList === "cn"
          ? "cn"
          : "stock";

  const [tab, setTab] = useState<Tab>(initialTab);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>("success");
  const [toastKey, setToastKey] = useState(0);

  const signedIn = Boolean(session?.user);
  const loginModal = useLoginModalOptional();

  /** H5: defer below-fold news/heatmap until idle; desktop ready immediately. */
  const heavyReady = useMobileDeferredReady(450);

  const boardsQuery = useMarketBoards(tab, {
    initialData:
      tab === "stock" && initialBoards?.asOf
        ? { boards: initialBoards.boards }
        : undefined,
    // Silent poll (~45s). Empty boards retry faster; RQ pauses intervals in
    // background tabs (refetchIntervalInBackground default false).
    refetchInterval: (query) => {
      const data = query.state.data?.boards;
      if (!data) return 20_000;
      const boards: Boards = {
        hot: data.hot ?? [],
        gainers: data.gainers ?? [],
        losers: data.losers ?? [],
      };
      return boardsHaveData(boards, tab) ? 45_000 : 20_000;
    },
  });
  const newsQuery = useMarketNews(tab, heavyReady && tab !== "cn");
  const sentimentQuery = useMarketSentiment(
    tab,
    heavyReady && tab !== "hk" && tab !== "cn",
  );
  const alertsQuery = useAlerts({ enabled: true });
  const watchlistQuery = useWatchlist({ enabled: signedIn });
  const addWatch = useAddWatchlistItem();
  const removeWatch = useRemoveWatchlistItem();
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const boards: Boards = useMemo(() => {
    const raw = boardsQuery.data?.boards;
    if (!raw) return EMPTY_BOARDS;
    return {
      hot: raw.hot ?? [],
      gainers: raw.gainers ?? [],
      losers: raw.losers ?? [],
    };
  }, [boardsQuery.data]);

  const watched = useMemo(() => {
    if (!signedIn) return new Set<string>();
    return new Set(
      (watchlistQuery.data?.items ?? []).map(
        (i) => `${i.assetType}:${i.symbol}`,
      ),
    );
  }, [signedIn, watchlistQuery.data]);

  const news = (newsQuery.data?.news ?? []).slice(0, 4);
  const sentiment = sentimentQuery.data?.market ?? null;
  const alertCount = (alertsQuery.data?.alerts ?? []).filter(
    (a) => a.status === "active",
  ).length;

  // Query dataUpdatedAt is set with Date.now(); it differs between SSR and the
  // client fetch, so the "updated at" text must wait for mount to hydrate.
  const mounted = useMounted();
  const loading = boardsQuery.isLoading && !boardsQuery.data;
  const error =
    boardsQuery.error instanceof Error
      ? boardsQuery.error.message
      : boardsQuery.error
        ? tCommon("error")
        : null;
  const updatedAt = boardsQuery.dataUpdatedAt
    ? new Date(boardsQuery.dataUpdatedAt)
    : null;

  async function toggleWatch(symbol: string, assetType: AssetType) {
    if (!signedIn) {
      loginModal?.openLogin();
      return;
    }
    const key = `${assetType}:${symbol}`;
    try {
      if (watched.has(key)) {
        await removeWatch.mutateAsync({ symbol, assetType });
        setToastTone("success");
        setToastMsg(tCommon("watchRemoved"));
        setToastKey((k) => k + 1);
      } else {
        await addWatch.mutateAsync({ symbol, assetType });
        setToastTone("success");
        setToastMsg(tCommon("watchAdded"));
        setToastKey((k) => k + 1);
      }
    } catch {
      setToastTone("error");
      setToastMsg(tCommon("error"));
      setToastKey((k) => k + 1);
    }
  }

  const kpiQuotes = boards.hot;
  const avgChange = useMemo(() => {
    if (!kpiQuotes.length) return 0;
    return (
      kpiQuotes.reduce((s, item) => s + (item.percentChange || 0), 0) /
      kpiQuotes.length
    );
  }, [kpiQuotes]);

  const topPerformer = useMemo(() => {
    const pct = (q: RankQuote) => {
      const n =
        q.percentChange ??
        (q as { changePercent?: number | null }).changePercent;
      return typeof n === "number" && Number.isFinite(n) ? n : 0;
    };
    if (tab === "crypto") {
      if (!boards.hot.length) return null;
      return [...boards.hot].sort((a, b) => pct(b) - pct(a))[0];
    }
    if (!boards.gainers.length) return null;
    return boards.gainers[0];
  }, [boards.gainers, boards.hot, tab]);

  const boardMeta: { key: Board; title: string }[] = [
    { key: "hot", title: t("rankHot") },
    { key: "gainers", title: t("gainers") },
    { key: "losers", title: t("losers") },
  ];

  const sectionTitle = tab === "crypto" ? t("popular") : t("rankBoards");

  const boardsUpdatedLabel = !mounted
    ? ""
    : loading
      ? tCommon("loading")
      : updatedAt
        ? `${t("updated")} ${formatTime(updatedAt)}`
        : "";

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-2 animate-[qtFade_0.45s_ease]">
      <TopToast
        key={toastKey}
        message={toastMsg}
        tone={toastTone}
        onDismiss={() => setToastMsg(null)}
      />
      <div className="shrink-0 space-y-2">
        <MarketsHeaderToolbar tab={tab} onTabChange={setTab} />

        <MarketsKpiStrip
          items={[
            {
              key: "tickers",
              label: t("kpiTickers"),
              value: String(kpiQuotes.length || 0),
            },
            {
              key: "avg",
              label: t("kpiAvgChange"),
              value: `${avgChange >= 0 ? "+" : ""}${avgChange.toFixed(2)}%`,
              valueClass:
                avgChange >= 0 ? "text-[var(--up)]" : "text-[var(--down)]",
            },
            {
              key: "top",
              label: t("kpiTop"),
              value: (() => {
                if (!topPerformer) return "-";
                const pct =
                  topPerformer.percentChange ??
                  (topPerformer as { changePercent?: number }).changePercent;
                if (typeof pct !== "number" || !Number.isFinite(pct)) {
                  return topPerformer.symbol;
                }
                return `${topPerformer.symbol} ${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
              })(),
              valueClass: "text-[var(--brand-text)]",
            },
            {
              key: "alerts",
              label: t("kpiAlerts"),
              value: String(alertCount),
              hint: t("kpiAlertsValue"),
              hintDot: alertCount > 0,
            },
          ]}
        />
      </div>

      {tab !== "crypto" && heavyReady ? (
        <IndustryHeatmap assetType={tab} />
      ) : tab !== "crypto" ? (
        <div className="min-h-[max(280px,calc(100dvh-13.5rem))] flex-1 animate-pulse bg-[var(--panel)] lg:min-h-[max(360px,calc(100dvh-15rem))]" />
      ) : null}

      <section className="min-w-0 shrink-0">
        <div className="qt-panel overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5 sm:px-4">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              {sectionTitle}
            </h2>
            <span className="text-xs text-[var(--muted)]">
              {boardsUpdatedLabel}
            </span>
          </div>

          {error ? (
            <div className="space-y-2 px-3 py-3 text-sm sm:px-4">
              <p className="text-[var(--down)]">{error}</p>
              <button
                type="button"
                className="qt-btn qt-btn-ghost px-3 py-1.5"
                onClick={() => void boardsQuery.refetch()}
              >
                {tCommon("retry")}
              </button>
            </div>
          ) : tab === "crypto" ? (
            <CryptoPopularTable
              items={boards.hot}
              loading={loading}
              watched={watched}
              onToggleWatch={toggleWatch}
              t={t}
            />
          ) : (
            <div className="grid min-w-0 divide-y divide-[var(--border)] xl:grid-cols-3 xl:divide-x xl:divide-y-0">
              {boardMeta.map(({ key, title }) => (
                <RankBoardPanel
                  key={key}
                  title={title}
                  items={boards[key]}
                  loading={loading}
                  watched={watched}
                  onToggleWatch={toggleWatch}
                  t={t}
                  framed={false}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {tab !== "cn" && heavyReady ? (
        <MarketsAsidePanels tab={tab} news={news} sentiment={sentiment} />
      ) : null}
    </div>
  );
}
