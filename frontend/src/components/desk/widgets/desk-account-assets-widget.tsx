"use client";

import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import {
  useTradingAccount,
  useTradingPositions,
} from "@/hooks/query/use-trading";
import { formatNumber } from "@/lib/format-number";
import { INITIAL_CASH } from "@/lib/trading/account";

type AccountDto = {
  cashBalance?: number;
};

type PositionRow = {
  marketValue?: number | null;
  unrealizedPnl?: number | null;
  qty?: number;
};

/** Desk 账户资产 — cash / MV / equity KPI (paper). */
export function DeskAccountAssetsWidget() {
  const t = useTranslations("desk");
  const { status } = useSession();
  const enabled = status === "authenticated";
  const accountQuery = useTradingAccount(enabled);
  const positionsQuery = useTradingPositions({ quotes: true, enabled });

  if (status === "loading") {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  if (!enabled) {
    return (
      <div className="flex h-full items-center justify-center p-3">
        <AuthLoginGate compact title={t("accountLogin")} />
      </div>
    );
  }

  if (accountQuery.isLoading || positionsQuery.isLoading) {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  const account = (accountQuery.data as { account?: AccountDto } | undefined)
    ?.account;
  const raw = positionsQuery.data as { positions?: PositionRow[] } | undefined;
  const rows = Array.isArray(raw?.positions) ? raw.positions : [];

  const cash = Number(account?.cashBalance ?? 0);
  const marketValue = rows.reduce(
    (sum, r) => sum + (typeof r.marketValue === "number" ? r.marketValue : 0),
    0,
  );
  const unrealized = rows.reduce(
    (sum, r) =>
      sum + (typeof r.unrealizedPnl === "number" ? r.unrealizedPnl : 0),
    0,
  );
  const equity = cash + marketValue;
  const sinceStart = equity - INITIAL_CASH;
  const sincePct = INITIAL_CASH > 0 ? (sinceStart / INITIAL_CASH) * 100 : 0;
  const exposurePct = equity > 0 ? (marketValue / equity) * 100 : 0;
  const openCount = rows.filter((r) => (r.qty ?? 0) !== 0).length;

  const pnlTone =
    sinceStart > 0
      ? "text-[var(--up)]"
      : sinceStart < 0
        ? "text-[var(--down)]"
        : "text-[var(--muted)]";

  const money = (n: number) =>
    formatNumber(n, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="qt-scroll h-full min-h-0 overflow-y-auto p-3">
      <div className="flex items-center gap-1.5">
        <span className="text-[12px] font-medium tracking-tight">
          {t("accountPaperName")}
        </span>
        <span className="inline-flex h-4 items-center bg-[color-mix(in_srgb,var(--up)_12%,transparent)] px-1 text-[10px] font-semibold leading-none text-[var(--up)]">
          {t("accountPaperBadge")}
        </span>
      </div>

      <div className="mt-3">
        <div className="text-[11px] leading-none text-[var(--muted)]">
          {t("accountEquity")}
        </div>
        <div className="mt-1.5 text-[22px] font-semibold leading-none tabular-nums tracking-tight">
          US${money(equity)}
        </div>
        <p className={`mt-1.5 text-[11px] tabular-nums ${pnlTone}`}>
          {sinceStart >= 0 ? "+" : ""}
          ${money(sinceStart)} ·{" "}
          {formatNumber(sincePct, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
          %
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--border)] pt-3 text-[11px]">
        <Metric label={t("accountCash")} value={`US$${money(cash)}`} />
        <Metric
          label={t("accountMarketValue")}
          value={`US$${money(marketValue)}`}
        />
        <Metric
          label={t("accountExposure")}
          value={`${formatNumber(exposurePct, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          })}%`}
        />
        <Metric
          label={t("accountUnrealized")}
          value={`${unrealized >= 0 ? "+" : ""}$${money(unrealized)}`}
          tone={
            unrealized > 0 ? "up" : unrealized < 0 ? "down" : undefined
          }
        />
        <Metric
          label={t("accountOpenPositions")}
          value={String(openCount)}
        />
      </dl>

      <div className="mt-4">
        <Link
          href="/portfolio"
          className="text-[12px] text-[var(--brand-text)] no-underline hover:underline"
        >
          {t("openPortfolio")}
        </Link>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] leading-none text-[var(--muted)]">{label}</dt>
      <dd
        className={`mt-1.5 truncate text-[13px] font-medium tabular-nums leading-none ${
          tone === "up"
            ? "text-[var(--up)]"
            : tone === "down"
              ? "text-[var(--down)]"
              : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
