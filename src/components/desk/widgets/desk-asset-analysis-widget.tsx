"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import type { PaperPosition } from "@/components/portfolio/types";
import { useTradingPositions } from "@/hooks/query/use-trading";
import type { AssetType } from "@/lib/types";

const PortfolioPositionsCharts = dynamic(
  () =>
    import("@/components/portfolio/portfolio-positions-charts").then((m) => ({
      default: m.PortfolioPositionsCharts,
    })),
  {
    ssr: false,
    loading: () => (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">…</p>
    ),
  },
);

type ApiRow = {
  id?: string;
  symbol?: string;
  assetType?: string;
  qty?: number;
  avgCost?: number;
  price?: number | null;
  marketValue?: number | null;
  unrealizedPnl?: number | null;
  unrealizedPnlPct?: number | null;
};

/** Desk 资产分析 — allocation donut + PnL bars. */
export function DeskAssetAnalysisWidget() {
  const t = useTranslations("desk");
  const { status } = useSession();
  const enabled = status === "authenticated";
  const query = useTradingPositions({ quotes: true, enabled });

  const positions = useMemo((): PaperPosition[] => {
    const raw = query.data as { positions?: ApiRow[] } | undefined;
    const rows = Array.isArray(raw?.positions) ? raw.positions : [];
    return rows
      .filter((r) => r.symbol && (r.qty ?? 0) !== 0)
      .map((r, i) => ({
        id: r.id ?? `${r.symbol}-${i}`,
        symbol: r.symbol!,
        assetType: (r.assetType as AssetType) ?? "stock",
        qty: Number(r.qty ?? 0),
        avgCost: Number(r.avgCost ?? 0),
        price: typeof r.price === "number" ? r.price : null,
        marketValue:
          typeof r.marketValue === "number" ? r.marketValue : null,
        unrealizedPnl:
          typeof r.unrealizedPnl === "number" ? r.unrealizedPnl : null,
        unrealizedPnlPct:
          typeof r.unrealizedPnlPct === "number"
            ? r.unrealizedPnlPct
            : null,
      }));
  }, [query.data]);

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

  if (query.isLoading) {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  if (positions.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center">
        <p className="text-[12px] text-[var(--muted)]">{t("analysisEmpty")}</p>
        <Link
          href="/portfolio"
          className="text-[12px] text-[var(--brand-text)] no-underline hover:underline"
        >
          {t("openPortfolio")}
        </Link>
      </div>
    );
  }

  return (
    <div className="qt-scroll h-full min-h-0 overflow-y-auto px-3 pb-3">
      <PortfolioPositionsCharts
        positions={positions}
        labels={{
          chartPnl: t("analysisPnl"),
          chartAllocation: t("analysisAllocation"),
        }}
      />
    </div>
  );
}
