"use client";

import { useTranslations } from "next-intl";
import type { PaperOrder } from "@/components/portfolio/types";
import { PortfolioPendingRow } from "@/components/portfolio/portfolio-pending-row";
import { EmptyStateBlock } from "@/components/symbol/shared/symbol-empty-art";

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
  hideTitle?: boolean;
};

export function PortfolioPendingOrders({
  orders,
  busy,
  onCancel,
  onModify,
  hideTitle = false,
}: Props) {
  const t = useTranslations("trading");
  const tMarket = useTranslations("market");

  return (
    <div>
      {!hideTitle ? (
        <h3 className="mb-2 text-sm font-semibold tracking-tight">
          {t("pendingOrders")}
        </h3>
      ) : null}
      {orders.length === 0 ? (
        <EmptyStateBlock art="history" label={t("emptyOrders")} compact />
      ) : (
        <div className="overflow-x-auto qt-scroll">
          <table className="min-w-[420px] w-full text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[12px] text-[var(--muted)]">
                <th className="pb-2 pr-3 font-medium">{tMarket("symbol")}</th>
                <th className="pb-2 pr-3 font-medium">{t("side")}</th>
                <th className="pb-2 pr-3 font-medium">{t("type")}</th>
                <th className="pb-2 pr-3 font-medium">{t("qty")}</th>
                <th className="pb-2 pr-3 font-medium">{tMarket("price")}</th>
                <th className="pb-2 font-medium text-right">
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
