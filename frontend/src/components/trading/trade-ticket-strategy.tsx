"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useMounted } from "@/hooks/use-mounted";
import { TradeStrategyPickModal } from "@/components/trading/trade-strategy-pick-modal";
import { subscribeSymbolShortcut } from "@/lib/shortcuts/bus";

export type TradeStrategyOpt = {
  id: string;
  name: string;
  description?: string | null;
  rules?: unknown;
  updatedAt?: string;
};

type Props = {
  strategies: TradeStrategyOpt[];
  strategyId: string;
  strategyName?: string | null;
  planStrategyId?: string;
  onStrategyId: (v: string) => void;
};

/**
 * Footer entry under the submit CTA — opens a picker modal (no inline form rows).
 */
export function TradeTicketStrategy({
  strategies,
  strategyId,
  strategyName = null,
  planStrategyId = "",
  onStrategyId,
}: Props) {
  const t = useTranslations("trading");
  const [open, setOpen] = useState(false);
  const mounted = useMounted();

  const label =
    strategies.find((s) => s.id === strategyId)?.name?.trim() ||
    strategyName?.trim() ||
    null;

  useEffect(() => {
    return subscribeSymbolShortcut((cmd) => {
      if (cmd === "strategyPick") setOpen(true);
    });
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 text-[11px] text-[var(--brand-text)] hover:underline"
      >
        {label ? t("strategyPickTagged", { name: label }) : t("strategyPickEntry")}
      </button>
      {mounted && open ? (
        <TradeStrategyPickModal
          strategies={strategies}
          strategyId={strategyId}
          planStrategyId={planStrategyId}
          onSelect={(id) => {
            onStrategyId(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
