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
import { useSession } from "@/lib/auth/react";
import { FxConvertPanel } from "@/components/trading/fx-convert-panel";
import { EquityCalendar } from "@/components/portfolio/equity-calendar";
import { PortfolioOrdersTabs } from "@/components/portfolio/portfolio-orders-tabs";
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
  /** True while first positions fetch has no data yet — show loading, not empty. */
  positionsLoading?: boolean;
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
    /** When empty but pending orders exist — clarify hang ≠ holdings. */
    emptyPositionsPendingHint?: string;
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
  positionsLoading = false,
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
    <section className="qt-panel p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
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
      <div className="mt-3 grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(260px,320px)] lg:divide-x lg:divide-[var(--border)]">
        <div className="min-w-0 space-y-3 lg:pr-4">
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
            {positionsLoading ? (
              <div
                className="mt-2 flex items-center justify-center gap-2 border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-5 text-[13px] text-[var(--muted)]"
                role="status"
                aria-live="polite"
              >
                <svg
                  className="h-4 w-4 shrink-0 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeOpacity="0.25"
                    strokeWidth="3"
                  />
                  <path
                    d="M22 12a10 10 0 0 1-10 10"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
                {labels.loading}
              </div>
            ) : positions.length === 0 ? (
              <div className="mt-2 flex flex-col items-center justify-center border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-5 text-center">
                <p className="text-[13px] font-medium text-[var(--foreground)]">
                  {labels.emptyPositions}
                </p>
                {pendingOrders.length > 0 &&
                labels.emptyPositionsPendingHint ? (
                  <p className="mt-1.5 max-w-md text-[12px] leading-snug text-[var(--muted)]">
                    {labels.emptyPositionsPendingHint}
                  </p>
                ) : labels.emptyPositionsCta ? (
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
                <table className="w-max min-w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[12px] text-[var(--muted)]">
                      <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                        {labels.symbol}
                      </th>
                      <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                        {labels.qty}
                      </th>
                      <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                        {labels.avgCost}
                      </th>
                      <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                        {labels.price}
                      </th>
                      <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                        {labels.marketValue}
                      </th>
                      <th className="pb-2 font-medium whitespace-nowrap text-left">
                        {labels.pnl}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map((p) => (
                      <tr
                        key={p.id}
                        className="border-b border-[var(--border)]/70 last:border-0"
                      >
                        <td className="py-2.5 pr-6 whitespace-nowrap">
                          <Link
                            href={`/symbol/${p.assetType}/${p.symbol}`}
                            className="font-semibold hover:text-[var(--brand-text)]"
                          >
                            {p.symbol}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-6 tabular-nums whitespace-nowrap">
                          {p.qty}
                        </td>
                        <td className="py-2.5 pr-6 tabular-nums whitespace-nowrap">
                          ${fmtMoney(p.avgCost, locale)}
                        </td>
                        <td className="py-2.5 pr-6 tabular-nums whitespace-nowrap">
                          {p.price != null
                            ? `$${fmtMoney(p.price, locale)}`
                            : "-"}
                        </td>
                        <td className="py-2.5 pr-6 tabular-nums whitespace-nowrap">
                          {p.marketValue != null
                            ? `$${fmtMoney(p.marketValue, locale)}`
                            : "-"}
                        </td>
                        <td
                          className={`py-2.5 text-left tabular-nums font-medium whitespace-nowrap ${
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

          <PortfolioOrdersTabs
            pendingOrders={pendingOrders}
            fills={fills}
            busy={ordersBusy}
            onCancel={onCancelOrder}
            onModify={onModifyOrder}
          />
        </div>

        <aside className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 lg:mt-0 lg:border-t-0 lg:pl-4 lg:pt-0">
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
