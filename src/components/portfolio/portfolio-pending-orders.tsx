"use client";

import { useTranslations } from "next-intl";
import type { PaperOrder } from "@/components/portfolio/types";
import { PortfolioPendingRow } from "@/components/portfolio/portfolio-pending-row";

type ModifyPatch = {
  id: string;
  qty: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
};

type Props = {
  orders: PaperOrder[];
  busy?: boolean;
  onCancel: (id: string) => void;
  onModify: (patch: ModifyPatch) => Promise<void>;
};

export function PortfolioPendingOrders({
  orders,
  busy,
  onCancel,
  onModify,
}: Props) {
  const t = useTranslations("trading");
  const tMarket = useTranslations("market");

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold tracking-tight">
        {t("pendingOrders")}
      </h3>
      {orders.length === 0 ? (
        <p className="text-[13px] text-[var(--muted)]">{t("emptyOrders")}</p>
      ) : (
        <div className="overflow-x-auto qt-scroll">
          <table className="min-w-[420px] w-full text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[11px] text-[var(--muted)]">
                <th className="pb-1.5 pr-3 font-semibold">{tMarket("symbol")}</th>
                <th className="pb-1.5 pr-3 font-semibold">{t("side")}</th>
                <th className="pb-1.5 pr-3 font-semibold">{t("type")}</th>
                <th className="pb-1.5 pr-3 font-semibold">{t("qty")}</th>
                <th className="pb-1.5 pr-3 font-semibold">{tMarket("price")}</th>
                <th className="pb-1.5 font-semibold text-right">
                  {tMarket("actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <PortfolioPendingRow
                  key={o.id}
                  order={o}
                  busy={busy}
                  onCancel={onCancel}
                  onModify={onModify}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
