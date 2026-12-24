"use client";

import { useCallback, useMemo } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import type { PaperOrder } from "@/components/portfolio/types";
import {
  TradeDeskFills,
  TradeDeskOrders,
} from "@/components/symbol/trade-desk/trade-desk-tables";
import { isTradePinCancelled } from "@/components/trading/trade-pin-gate";
import {
  useCancelOrder,
  useModifyOrder,
  useTradingOrders,
} from "@/hooks/query/use-trading";
import { formatNumber } from "@/lib/format-number";

export type DeskOrdersMode = "today" | "history" | "fills";

type Props = {
  mode: DeskOrdersMode;
};

function startOfLocalDayMs() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function fillDayMs(o: PaperOrder): number | null {
  const raw = o.filledAt ?? o.createdAt;
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

/** Desk 当日订单 / 历史订单 / 当日成交统计. */
export function DeskOrdersWidget({ mode }: Props) {
  const t = useTranslations("desk");
  const tTrade = useTranslations("trading");
  const { status } = useSession();
  const enabled = status === "authenticated";
  const ordersQuery = useTradingOrders({ enabled });
  const cancelOrder = useCancelOrder();
  const modifyOrder = useModifyOrder();
  const busy = cancelOrder.isPending || modifyOrder.isPending;

  const { pending, history, fillsToday, fillStats } = useMemo(() => {
    const all =
      ((ordersQuery.data as { orders?: PaperOrder[] } | undefined)?.orders ??
        []) as PaperOrder[];
    const dayStart = startOfLocalDayMs();
    const pendingRows = all.filter((o) => o.status === "pending");
    const historyRows = all.filter((o) => o.status !== "pending");
    const fills = all.filter((o) => o.status === "filled");
    const fillsTodayRows = fills.filter((o) => {
      const ms = fillDayMs(o);
      return ms != null && ms >= dayStart;
    });
    let notional = 0;
    let buyN = 0;
    let sellN = 0;
    for (const o of fillsTodayRows) {
      const px = o.filledPrice ?? 0;
      notional += Math.abs(px * o.qty);
      if (o.side === "buy") buyN += 1;
      else sellN += 1;
    }
    return {
      pending: pendingRows,
      history: historyRows,
      fillsToday: fillsTodayRows,
      fillStats: { count: fillsTodayRows.length, buyN, sellN, notional },
    };
  }, [ordersQuery.data]);

  const onCancel = useCallback(
    (id: string) => {
      void cancelOrder.mutateAsync(id).catch((err) => {
        if (!isTradePinCancelled(err)) throw err;
      });
    },
    [cancelOrder],
  );

  const onModify = useCallback(
    async (patch: {
      id: string;
      qty: number;
      limitPrice?: number | null;
      stopPrice?: number | null;
    }) => {
      try {
        await modifyOrder.mutateAsync(patch);
      } catch (err) {
        if (isTradePinCancelled(err)) return;
        throw err;
      }
    },
    [modifyOrder],
  );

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
        <AuthLoginGate compact title={t("tradeLogin")} />
      </div>
    );
  }

  if (ordersQuery.isLoading) {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  if (mode === "fills") {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="grid shrink-0 grid-cols-3 gap-2 border-b border-[var(--border)] px-3 py-2.5 text-[11px]">
          <Stat label={t("fillsCount")} value={String(fillStats.count)} />
          <Stat
            label={t("fillsBuySell")}
            value={`${fillStats.buyN}/${fillStats.sellN}`}
          />
          <Stat
            label={t("fillsNotional")}
            value={`$${formatNumber(fillStats.notional, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}`}
          />
        </div>
        <div className="min-h-0 flex-1">
          <TradeDeskFills fills={fillsToday} />
        </div>
      </div>
    );
  }

  if (mode === "today") {
    return (
      <div className="flex h-full min-h-0 flex-col p-1">
        <TradeDeskOrders
          orders={pending}
          busy={busy}
          onCancel={onCancel}
          onModify={onModify}
          emptyLabel={tTrade("emptyOrders")}
          showActions
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col p-1">
      <TradeDeskOrders
        orders={history}
        emptyLabel={tTrade("deskEmptyHistory")}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] text-[var(--muted)]">{label}</div>
      <div className="mt-0.5 truncate text-[13px] font-semibold tabular-nums">
        {value}
      </div>
    </div>
  );
}
