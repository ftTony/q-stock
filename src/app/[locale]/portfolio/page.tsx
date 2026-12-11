"use client";

import { useMemo, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AccountPageLoading } from "@/components/auth/account-page-fill";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import { PortfolioPaperSection } from "@/components/portfolio/portfolio-paper-section";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  useCancelOrder,
  useModifyOrder,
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
  const [resetOpen, setResetOpen] = useState(false);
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
  const modifyOrderMut = useModifyOrder();
  const resetAccountMut = useResetPaperAccount();
  const ordersBusy = cancelOrderMut.isPending || modifyOrderMut.isPending;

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
  /** API already caps take; client pages in PortfolioRecentFills. */
  const fills = (
    ((fillsQuery.data as { orders?: PaperOrder[] } | undefined)?.orders ??
      []) as PaperOrder[]
  );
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

  async function confirmResetAccount() {
    setTradeMsg(null);
    try {
      await resetAccountMut.mutateAsync("cash");
      setResetOpen(false);
      setTradeMsg(tTrade("resetDone"));
    } catch {
      /* keep dialog open so user can retry / cancel */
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

  async function modifyOrder(patch: {
    id: string;
    qty: number;
    limitPrice?: number | null;
    stopPrice?: number | null;
  }) {
    try {
      await modifyOrderMut.mutateAsync(patch);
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
    <div className="space-y-2 animate-[qtFade_0.45s_ease]">
      <section className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
        </div>
      </section>

      <PortfolioPaperSection
        cash={cash}
        positionsValue={positionsValue}
        equity={equity}
        positions={positions}
        positionsLoading={positionsQuery.isPending}
        pendingOrders={pendingOrders}
        fills={fills}
        tradeMsg={tradeMsg}
        resetting={resetting}
        onReset={() => setResetOpen(true)}
        onCancelOrder={cancelOrder}
        onModifyOrder={modifyOrder}
        ordersBusy={ordersBusy}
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
          emptyPositionsPendingHint: tTrade("emptyPositionsPendingHint"),
          symbol: tMarket("symbol"),
          qty: tTrade("qty"),
          avgCost: tTrade("avgCost"),
          price: tMarket("price"),
          pnl: tTrade("pnl"),
        }}
      />

      <ConfirmDialog
        open={resetOpen}
        title={tTrade("resetConfirmTitle")}
        description={tTrade("resetConfirm")}
        cancelLabel={tTrade("confirmOrderCancel")}
        confirmLabel={tTrade("reset")}
        tone="danger"
        showClose
        size="md"
        busy={resetting}
        onCancel={() => {
          if (!resetting) setResetOpen(false);
        }}
        onConfirm={() => void confirmResetAccount()}
      />
    </div>
  );
}
