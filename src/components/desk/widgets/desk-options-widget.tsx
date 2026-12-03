"use client";

import { SymbolDerivativesPanel } from "@/components/symbol/panels/symbol-derivatives-panel";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

export function DeskOptionsWidget({ widget, onChangeSymbol }: Props) {
  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <DeskBoundBody openPicker={openPicker}>
          <div className="h-full min-h-0 overflow-hidden pt-6">
            <SymbolDerivativesPanel symbol={symbol} assetType={assetType} />
          </div>
        </DeskBoundBody>
      )}
    </DeskSymbolBinder>
  );
}
