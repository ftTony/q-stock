"use client";

import dynamic from "next/dynamic";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

const TradePanel = dynamic(
  () =>
    import("@/components/trading/trade-panel").then((m) => m.TradePanel),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-[12px] text-[var(--muted)]">
        …
      </div>
    ),
  },
);

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

/** Desk 下单组件 — symbol-bound TradePanel. */
export function DeskTradeTicketWidget({ widget, onChangeSymbol }: Props) {
  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <TicketBody
          symbol={symbol}
          assetType={assetType}
          openPicker={openPicker}
        />
      )}
    </DeskSymbolBinder>
  );
}

function TicketBody({
  symbol,
  assetType,
  openPicker,
}: {
  symbol: string;
  assetType: AssetType;
  openPicker: () => void;
}) {
  const quoteQuery = useSymbolQuote(symbol, assetType, {
    refetchInterval: 15_000,
  });
  const quote = quoteQuery.data?.quote ?? null;

  return (
    <DeskBoundBody openPicker={openPicker}>
      <div className="qt-scroll h-full min-h-0 overflow-y-auto pt-6">
        <TradePanel
          symbol={symbol}
          assetType={assetType}
          lastPrice={quote?.price ?? null}
          percentChange={quote?.percentChange ?? null}
          quoteName={quote?.nameZh ?? quote?.name ?? null}
          bid={quote?.bid ?? null}
          ask={quote?.ask ?? null}
          density="stack"
        />
      </div>
    </DeskBoundBody>
  );
}
