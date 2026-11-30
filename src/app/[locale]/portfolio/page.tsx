"use client";

import { useMemo, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AccountPageLoading } from "@/components/auth/account-page-fill";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import { PortfolioPaperSection } from "@/components/portfolio/portfolio-paper-section";
import {
  useCancelOrder,
  useResetPaperAccount,
  useTradingAccount,
  useTradingOrders,
  useTradingPositions,
} from "@/hooks/query/use-trading";
import type {
  PaperOrder,
  PaperPosition,
} from "@/components/portfolio/types";
import { isTradePinCancelled } from "@/components/trading/trade-pin-gate";

export default function PortfolioPage() {
  const t = useTranslations("portfolio");
  const tMarket = useTranslations("market");
  const tTrade = useTranslations("trading");
  const { data: session, status } = useSession();

  const [tradeMsg, setTradeMsg] = useState<string | null>(null);
  const signedIn = Boolean(session?.user);

  const accountQuery = useTradingAccount(signedIn);
  const positionsQuery = useTradingPositions({
    quotes: true,
    enabled: signedIn,
  });
  const pendingQuery = useTradingOrders({
    status: "pending",
    enabled: signedIn,
  });
  const fillsQuery = useTradingOrders({ status: "filled", enabled: signedIn });
  const cancelOrderMut = useCancelOrder();
  const resetAccountMut = useResetPaperAccount();

  const accountDto = (
    accountQuery.data as {
      account?: {
        cashBalance?: number;
        wallets?: Array<{ currency: string; balance: number }>;
        borrowedBalance?: number;
        accountType?: "cash" | "margin";
      };
    } | undefined
  )?.account;
  const cash = accountDto?.cashBalance ?? 0;
  const wallets = (accountDto?.wallets ?? []) as Array<{
    currency: "USD" | "HKD" | "CNY" | "USDT";
    balance: number;
  }>;
  const borrowedBalance = accountDto?.borrowedBalance ?? 0;
  const positions =
    ((positionsQuery.data as { positions?: PaperPosition[] } | undefined)
      ?.positions ?? []) as PaperPosition[];
  const pendingOrders =
    ((pendingQuery.data as { orders?: PaperOrder[] } | undefined)?.orders ??
      []) as PaperOrder[];
  const fills = (
    ((fillsQuery.data as { orders?: PaperOrder[] } | undefined)?.orders ??
      []) as PaperOrder[]
  ).slice(0, 10);
  const resetting = resetAccountMut.isPending;

  const positionsValue = useMemo(
    () =>
      positions.reduce(
        (s, p) => s + (p.marketValue ?? p.qty * p.avgCost),
        0,
      ),
    [positions],
  );

  const equity = cash + positionsValue;

  async function resetAccount() {
    if (!window.confirm(tTrade("resetConfirm"))) return;
    setTradeMsg(null);
    try {
      await resetAccountMut.mutateAsync("cash");
      setTradeMsg(tTrade("resetDone"));
    } catch {
      /* ignore */
    }
  }

  async function cancelOrder(id: string) {
    try {
      await cancelOrderMut.mutateAsync(id);
    } catch (err) {
      if (isTradePinCancelled(err)) return;
      throw err;
    }
  }

  if (status === "loading") {
    return <AccountPageLoading />;
  }

  if (!session?.user) {
    return (
      <AuthLoginGate
        fill
        title={t("loginTitle")}
        body={t("loginBody")}
        hint={t("loginHint")}
      />
    );
  }

  const headerBtn =
    "qt-btn inline-flex h-8 items-center justify-center px-3 text-[13px] font-medium leading-none";

  return (
    <div className="space-y-2.5 animate-[qtFade_0.45s_ease] lg:space-y-5">
      <section className="flex flex-col gap-2 px-3 pt-2 sm:flex-row sm:items-center sm:justify-between lg:gap-3 lg:px-0 lg:pt-0">
        <div className="min-w-0">
          <h1 className="text-base font-semibold tracking-tight sm:text-xl">
            {t("title")}
          </h1>
          <p className="mt-0.5 max-w-2xl text-[12px] leading-snug text-[var(--muted)] sm:mt-1 sm:text-[13px] sm:leading-relaxed">
            {t("desc")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Link href="/review" className={`${headerBtn} qt-btn-ghost`}>
            {t("openReview")}
          </Link>
          <Link href="/watchlist" className={`${headerBtn} qt-btn-ghost`}>
            {t("openWatchlist")}
          </Link>
          <Link href="/alerts" className={`${headerBtn} qt-btn-primary`}>
            + {tMarket("create")}
          </Link>
        </div>
      </section>

      <PortfolioPaperSection
        cash={cash}
        positionsValue={positionsValue}
        equity={equity}
        positions={positions}
        pendingOrders={pendingOrders}
        fills={fills}
        tradeMsg={tradeMsg}
        resetting={resetting}
        onReset={() => void resetAccount()}
        onCancelOrder={cancelOrder}
        onFxDone={() => void accountQuery.refetch()}
        accountType="cash"
        wallets={wallets}
        borrowedBalance={borrowedBalance}
        labels={{
          accountTitle: tTrade("accountTitle"),
          accountDesc: tTrade("accountDesc"),
          reset: tTrade("reset"),
          riskSettings: tTrade("riskSettings"),
          loading: tTrade("loading"),
          cash: tTrade("cash"),
          marketValue: tTrade("marketValue"),
          equity: tTrade("equity"),
          positions: tTrade("positions"),
          chartPnl: tTrade("chartPnl"),
          chartAllocation: tTrade("chartAllocation"),
          emptyPositions: tTrade("emptyPositions"),
          emptyPositionsCta: tTrade("emptyPositionsCta"),
          symbol: tMarket("symbol"),
          qty: tTrade("qty"),
          avgCost: tTrade("avgCost"),
          price: tMarket("price"),
          pnl: tTrade("pnl"),
          pendingOrders: tTrade("pendingOrders"),
          emptyOrders: tTrade("emptyOrders"),
          recentFills: tTrade("recentFills"),
          emptyFills: tTrade("emptyFills"),
          cancel: tTrade("cancel"),
          side: (key) => tTrade(key),
          type: (key) => tTrade(key),
        }}
      />
    </div>
  );
}
