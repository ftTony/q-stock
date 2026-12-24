"use client";

import dynamic from "next/dynamic";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";

const SymbolIndexConstituentsPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-index-constituents-panel").then(
      (m) => ({ default: m.SymbolIndexConstituentsPanel }),
    ),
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

/** 成分股列表 — index constituents for the bound index symbol. */
export function DeskConstituentsWidget({ widget, onChangeSymbol }: Props) {
  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType }) => (
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <SymbolIndexConstituentsPanel
            symbol={symbol || "SPX"}
            assetType={assetType}
          />
        </div>
      )}
    </DeskSymbolBinder>
  );
}
