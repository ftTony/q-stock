"use client";

import { SymbolRailDepth } from "@/components/symbol/rail/symbol-rail-depth";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
  mode: "book" | "ticks";
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

export function DeskDepthWidget({ widget, mode, onChangeSymbol }: Props) {
  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <DeskBoundBody openPicker={openPicker}>
          <div className="qt-scroll h-full overflow-y-auto pt-6">
            <SymbolRailDepth
              mode={mode}
              symbol={symbol}
              assetType={assetType}
            />
          </div>
        </DeskBoundBody>
      )}
    </DeskSymbolBinder>
  );
}
