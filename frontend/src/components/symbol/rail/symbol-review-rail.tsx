"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import { EmptyStateBlock } from "@/components/symbol/shared/symbol-empty-art";
import { resolveReviseStrategyId } from "@/components/symbol/rail/resolve-revise-strategy-id";
import { RailPanelSkeleton } from "@/components/ui/panel-skeleton";
import { useStrategiesList } from "@/hooks/query/use-strategies";
import { useTradingOrders } from "@/hooks/query/use-trading";
import { useMounted } from "@/hooks/use-mounted";
import { formatNumber, formatTime } from "@/lib/format-number";
import {
  deviationFlags,
  type DeviationFlag,
} from "@/lib/review/deviation";
import type { AssetType } from "@/lib/types";

type OrderRow = {
  id: string;
  side: "buy" | "sell";
  type: string;
  qty: number;
  filledPrice: number | null;
  status: string;
  emotionTags: string[];
  invalidationNote: string | null;
  strategyId: string | null;
  strategyName?: string | null;
  createdAt: string;
  filledAt: string | null;
};

type Filter = "all" | "tagged" | "flags";

type Props = {
  symbol: string;
  assetType: AssetType;
  strategyNameById?: Record<string, string>;
  /** Live bound id from plan rail (preferred over localStorage). */
  boundStrategyId?: string | null;
  highlightOrderId?: string | null;
  onOpenPlan?: () => void;
};

const FLAG_TO_RAIL: Record<DeviationFlag, string> = {
  noTag: "reviewNoTag",
  noInvalidation: "reviewNoInvalidation",
  fomo: "reviewFomo",
  panic: "reviewPanic",
  revenge: "reviewRevenge",
  oversizing: "reviewOversizing",
  noPlan: "reviewNoPlan",
};

function deviationChips(
  order: OrderRow,
  t: (k: string) => string,
): string[] {
  return deviationFlags(order).map((f) => t(FLAG_TO_RAIL[f]));
}

function invalidationLabel(note: string | null | undefined): string | null {
  if (!note?.trim()) return null;
  const m = note.match(/invalidation\s*=\s*(\d+(\.\d+)?)/i);
  if (m?.[1]) return m[1];
  return note.trim();
}

export function SymbolReviewRail({
  symbol,
  assetType,
  strategyNameById = {},
  boundStrategyId = null,
  highlightOrderId = null,
  onOpenPlan,
}: Props) {
  const t = useTranslations("symbolRail");
  const locale = useLocale();
  const router = useRouter();
  const mounted = useMounted();
  const { data: session, status } = useSession();
  const [filter, setFilter] = useState<Filter>("all");
  const signedIn = Boolean(session?.user);
  const highlightRef = useRef<HTMLLIElement | null>(null);

  const ordersQuery = useTradingOrders({
    symbol,
    assetType,
    enabled: signedIn,
  });
  const strategiesQuery = useStrategiesList(locale, signedIn);

  const orders =
    ((ordersQuery.data as { orders?: OrderRow[] } | undefined)?.orders ??
      []) as OrderRow[];
  const loading = ordersQuery.isLoading;

  const resolvedNames = useMemo(() => {
    const map: Record<string, string> = {};
    const data = strategiesQuery.data;
    if (!data) return map;
    for (const s of [...(data.templates ?? []), ...(data.strategies ?? [])]) {
      map[s.id] = s.name;
    }
    return map;
  }, [strategiesQuery.data]);

  const nameById = useMemo(
    () => ({ ...resolvedNames, ...strategyNameById }),
    [resolvedNames, strategyNameById],
  );

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === "cancelled" || o.status === "rejected") return false;
      if (filter === "tagged") return Boolean(o.strategyId);
      if (filter === "flags") return deviationChips(o, t).length > 0;
      return true;
    });
  }, [orders, filter, t]);

  const onReviseRules = useCallback(() => {
    const id = resolveReviseStrategyId(
      assetType,
      symbol,
      orders,
      boundStrategyId,
    );
    if (id) {
      router.push(`/strategies/${id}`);
      return;
    }
    onOpenPlan?.();
  }, [assetType, symbol, orders, boundStrategyId, router, onOpenPlan]);

  useEffect(() => {
    if (!highlightOrderId || loading) return;
    highlightRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [highlightOrderId, loading, filtered.length]);

  if (!mounted || status === "loading") {
    return <RailPanelSkeleton rows={6} label={t("reviewLoading")} />;
  }

  if (!session?.user) {
    return (
      <div className="flex min-h-full flex-1 flex-col items-center justify-center px-4 py-8">
        <AuthLoginGate
          compact
          title={t("planLogin")}
          body={t("reviewSubtitle")}
          hint=""
        />
      </div>
    );
  }

  const empty = !loading && filtered.length === 0;

  return (
    <div className="flex min-h-full flex-col px-3 pb-3 pt-2">
      <div
        role="tablist"
        className="aw-chip-tabs aw-chip-tabs--flush shrink-0"
      >
        {(
          [
            ["all", t("reviewFilterAll")],
            ["tagged", t("reviewFilterTagged")],
            ["flags", t("reviewFilterFlags")],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            data-active={filter === value}
            onClick={() => setFilter(value)}
            className="aw-chip"
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <RailPanelSkeleton rows={5} label={t("reviewLoading")} className="flex-1 px-0" />
      ) : null}

      {empty ? (
        <EmptyStateBlock art="review" label={t("reviewEmpty")} compact>
          {onOpenPlan ? (
            <button
              type="button"
              onClick={onOpenPlan}
              className="qt-btn qt-btn-primary mt-2 !h-8 !rounded-none !px-3 !text-[12px]"
            >
              {t("reviewGoPlan")}
            </button>
          ) : null}
        </EmptyStateBlock>
      ) : null}

      {!loading && filtered.length > 0 ? (
        <ul className="min-h-0 flex-1 divide-y divide-[var(--aw-hairline,var(--border))]">
          {filtered.map((o) => {
            const chips = deviationChips(o, t);
            const price = o.filledPrice;
            const when = o.filledAt || o.createdAt;
            const inv = invalidationLabel(o.invalidationNote);
            const highlighted = highlightOrderId === o.id;
            return (
              <li
                key={o.id}
                ref={highlighted ? highlightRef : undefined}
                data-highlight={highlighted ? "true" : undefined}
                className={`space-y-1.5 py-2.5 ${
                  highlighted
                    ? "-mx-1 rounded border border-[color-mix(in_srgb,var(--brand)_35%,var(--aw-hairline,var(--border)))] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)] px-1"
                    : ""
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`text-[12px] font-medium ${
                      o.side === "buy"
                        ? "text-[var(--up)]"
                        : "text-[var(--down)]"
                    }`}
                  >
                    {o.side === "buy" ? t("reviewBuy") : t("reviewSell")} {" "}
                    <span className="tabular-nums text-[var(--foreground)]">
                      {formatNumber(o.qty, {
                        maximumFractionDigits: 4,
                        locale,
                      })}
                    </span>
                    {price != null ? (
                      <span className="tabular-nums text-[var(--muted)]">
                        {" "}
                        @ {formatNumber(price, {
                          maximumFractionDigits: 2,
                          locale,
                        })}
                      </span>
                    ) : null}
                  </span>
                  <span className="aw-caption shrink-0 tabular-nums">
                    {formatTime(new Date(when))}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {o.strategyId ? (
                    <Link
                      href={`/strategies/${o.strategyId}`}
                      className="rounded border border-[var(--aw-hairline,var(--border))] px-1.5 py-0.5 text-[12px] text-[var(--brand-text)]"
                    >
                      {o.strategyName ||
                        nameById[o.strategyId] ||
                        t("reviewTagged")}
                    </Link>
                  ) : null}
                  {inv ? (
                    <span className="rounded border border-[var(--aw-hairline,var(--border))] px-1.5 py-0.5 text-[12px] tabular-nums text-[var(--muted)]">
                      {t("reviewInvalidation", { price: inv })}
                    </span>
                  ) : null}
                  {chips.map((c) => (
                    <span
                      key={c}
                      className="rounded border border-[var(--aw-hairline,var(--border))] px-1.5 py-0.5 text-[12px] text-[var(--muted)]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mt-auto shrink-0 space-y-1.5 border-t border-[var(--aw-hairline,var(--border))] pt-3">
        <p className="aw-caption leading-snug">{t("reviewFootnote")}</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          <button
            type="button"
            onClick={onReviseRules}
            className="aw-text-link text-[12px]"
          >
            {t("reviewRevise")}
          </button>
          <Link href="/review" className="aw-text-link text-[12px]">
            {t("reviewOpenDesk")}
          </Link>
        </div>
      </div>
    </div>
  );
}
