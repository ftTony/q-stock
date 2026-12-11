"use client";

import { useLocale } from "next-intl";
import dynamic from "next/dynamic";
import { formatNumber } from "@/lib/format-number";
import { Link } from "@/i18n/routing";
import { SubmitButton } from "@/components/ui/submit-button";
import { fmtMoney } from "@/components/portfolio/format";
import { PortfolioTodayRiskCard } from "@/components/portfolio/portfolio-today-risk-card";
import type { PaperOrder, PaperPosition } from "@/components/portfolio/types";
import { prefetchSettingsModal } from "@/components/layout/shell-ui-prefetch";
import { useSettingsModalOptional } from "@/components/settings/settings-modal-context";

import { useSession } from "next-auth/react";
import { FxConvertPanel } from "@/components/trading/fx-convert-panel";
import { EquityCalendar } from "@/components/portfolio/equity-calendar";
import { PortfolioPendingOrders } from "@/components/portfolio/portfolio-pending-orders";
import { PortfolioRecentFills } from "@/components/portfolio/portfolio-recent-fills";
import type { PaperCurrency } from "@/lib/trading/currencies";

const PortfolioPositionsCharts = dynamic(
  () =>
    import("@/components/portfolio/portfolio-positions-charts").then((m) => ({
      default: m.PortfolioPositionsCharts,
    })),
);

type Props = {
  cash: number;
  positionsValue: number;
  equity: number;
  positions: PaperPosition[];
  pendingOrders: PaperOrder[];
  fills: PaperOrder[];
  tradeMsg: string | null;
  resetting: boolean;
  onReset: () => void;
  onCancelOrder: (id: string) => void;
  onModifyOrder: (patch: {
    id: string;
    qty: number;
    limitPrice?: number | null;
    stopPrice?: number | null;
  }) => Promise<void>;
  ordersBusy?: boolean;
  onFxDone?: () => void;
  accountType?: "cash" | "margin";
  wallets?: Array<{ currency: PaperCurrency; balance: number }>;
  borrowedBalance?: number;
  labels: {
    accountTitle: string;
    accountDesc: string;
    reset: string;
    riskSettings: string;
    loading: string;
    cash: string;
    marketValue: string;
    equity: string;
    positions: string;
    chartPnl: string;
    chartAllocation: string;
    emptyPositions: string;
    emptyPositionsCta?: string;
    symbol: string;
    qty: string;
    avgCost: string;
    price: string;
    pnl: string;
  };
};

export function PortfolioPaperSection({
  cash,
  positionsValue,
  equity,
  positions,
  pendingOrders,
  fills,
  tradeMsg,
  resetting,
  onReset,
  onCancelOrder,
  onModifyOrder,
  ordersBusy = false,
  onFxDone,
  accountType = "cash",
  wallets = [],
  borrowedBalance = 0,
  labels,
}: Props) {
  const locale = useLocale();
  const settingsModal = useSettingsModalOptional();
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);
  const actionBtn =
    "qt-btn qt-btn-ghost inline-flex h-8 items-center justify-center px-3 text-[12px] font-medium leading-none";

  return (
    <section className="qt-panel mx-3 p-3 sm:p-5 lg:mx-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
            {labels.accountTitle}
          </h2>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--muted)] sm:text-[13px]">
            {labels.accountDesc}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {settingsModal ? (
            <button
              type="button"
              className={actionBtn}
              onMouseEnter={() => {
                void prefetchSettingsModal();
              }}
              onFocus={() => {
                void prefetchSettingsModal();
              }}
              onClick={() => settingsModal.openSettings()}
            >
              {labels.riskSettings}
            </button>
          ) : (
            <Link href="/settings" className={actionBtn}>
              {labels.riskSettings}
            </Link>
          )}
          <SubmitButton
            type="button"
            loading={resetting}
            loadingLabel={labels.loading}
            onClick={onReset}
            className={actionBtn}
          >
            {labels.reset}
          </SubmitButton>
        </div>
      </div>
      {tradeMsg ? (
        <p className="mt-2 text-xs text-[var(--muted)]">{tradeMsg}</p>
      ) : null}

      {/* Desktop: main book left, risk+FX right. Mobile: stack. */}
      <div className="mt-4 grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(260px,320px)] lg:divide-x lg:divide-[var(--border)]">
        <div className="min-w-0 space-y-4 lg:pr-5">
          <div className="grid grid-cols-2 divide-y divide-[var(--border)] border-y border-[var(--border)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="min-w-0 px-3 py-3">
              <div className="text-[11px] text-[var(--muted)]">{labels.cash}</div>
              <div className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
                ${fmtMoney(cash, locale)}
              </div>
            </div>
            <div className="min-w-0 px-3 py-3">
              <div className="text-[11px] text-[var(--muted)]">
                {labels.marketValue}
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
                ${fmtMoney(positionsValue, locale)}
              </div>
            </div>
            <div className="col-span-2 min-w-0 px-3 py-3 sm:col-span-1">
              <div className="text-[11px] text-[var(--muted)]">
                {labels.equity}
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-[var(--brand-text)] sm:text-xl">
                ${fmtMoney(equity, locale)}
              </div>
            </div>
          </div>

          <EquityCalendar />

          {positions.length > 0 ? (
            <PortfolioPositionsCharts
              positions={positions}
              labels={{
                chartPnl: labels.chartPnl,
                chartAllocation: labels.chartAllocation,
              }}
            />
          ) : null}

          <div className="border-t border-[var(--border)] pt-3">
            <h3 className="text-sm font-semibold tracking-tight">
              {labels.positions}
            </h3>
            {positions.length === 0 ? (
              <div className="mt-2 flex flex-col items-center justify-center border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-5 text-center">
                <p className="text-[13px] font-medium text-[var(--foreground)]">
                  {labels.emptyPositions}
                </p>
                {labels.emptyPositionsCta ? (
                  <Link
                    href="/markets"
                    className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium no-underline hover:underline"
                    style={{ color: "var(--brand-text)" }}
                  >
                    {labels.emptyPositionsCta}
                    <svg
                      className="h-3.5 w-3.5 shrink-0"
                      viewBox="0 0 12 12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="M4.5 2.5L8 6l-3.5 3.5" />
                    </svg>
                  </Link>
                ) : null}
              </div>
            ) : (
              <div className="mt-2 overflow-x-auto qt-scroll">
                <table className="min-w-[560px] w-full text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-left text-[11px] text-[var(--muted)]">
                      <th className="pb-2 pr-3 font-semibold">
                        {labels.symbol}
                      </th>
                      <th className="pb-2 pr-3 font-semibold">{labels.qty}</th>
                      <th className="pb-2 pr-3 font-semibold">
                        {labels.avgCost}
                      </th>
                      <th className="pb-2 pr-3 font-semibold">
                        {labels.price}
                      </th>
                      <th className="pb-2 pr-3 font-semibold">
                        {labels.marketValue}
                      </th>
                      <th className="pb-2 font-semibold">{labels.pnl}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map((p) => (
                      <tr
                        key={p.id}
                        className="border-b border-[var(--border)]/70 last:border-0"
                      >
                        <td className="py-2.5 pr-3">
                          <Link
                            href={`/symbol/${p.assetType}/${p.symbol}`}
                            className="font-semibold hover:text-[var(--brand-text)]"
                          >
                            {p.symbol}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">{p.qty}</td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          ${fmtMoney(p.avgCost, locale)}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {p.price != null
                            ? `$${fmtMoney(p.price, locale)}`
                            : "-"}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {p.marketValue != null
                            ? `$${fmtMoney(p.marketValue, locale)}`
                            : "-"}
                        </td>
                        <td
                          className={`py-2.5 tabular-nums font-medium ${
                            (p.unrealizedPnl ?? 0) >= 0
                              ? "text-[var(--up)]"
                              : "text-[var(--down)]"
                          }`}
                        >
                          {p.unrealizedPnl != null
                            ? `${p.unrealizedPnl >= 0 ? "+" : ""}$${fmtMoney(p.unrealizedPnl, locale)}${
                                p.unrealizedPnlPct != null
                                  ? ` (${formatNumber(p.unrealizedPnlPct, {
                                      minimumFractionDigits: 1,
                                      maximumFractionDigits: 1,
                                      locale,
                                    })}%)`
                                  : ""
                              }`
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid gap-0 border-t border-[var(--border)] sm:grid-cols-2 sm:divide-x sm:divide-[var(--border)]">
            <div className="pt-4 sm:pr-4">
              <PortfolioPendingOrders
                orders={pendingOrders}
                busy={ordersBusy}
                onCancel={onCancelOrder}
                onModify={onModifyOrder}
              />
            </div>
            <div className="border-t border-[var(--border)] pt-4 sm:border-t-0 sm:pl-4">
              <PortfolioRecentFills fills={fills} />
            </div>
          </div>
        </div>

        <aside className="mt-4 space-y-3 border-t border-[var(--border)] pt-4 lg:mt-0 lg:border-t-0 lg:pl-5 lg:pt-0">
          <PortfolioTodayRiskCard signedIn={signedIn} />
          {wallets.length > 0 ? (
            <FxConvertPanel
              accountType={accountType}
              wallets={wallets}
              borrowedBalance={borrowedBalance}
              onDone={onFxDone}
              compact
              className="space-y-2.5 border-t border-[var(--border)] pt-3"
            />
          ) : null}
        </aside>
      </div>
    </section>
  );
}
