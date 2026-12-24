"use client";

import { SymbolFundsPanel } from "@/components/symbol/panels/symbol-funds-panel";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

export function DeskFundsWidget({ widget, onChangeSymbol }: Props) {
  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <DeskBoundBody openPicker={openPicker}>
          <div className="qt-scroll h-full overflow-y-auto px-3 pb-3 pt-7">
            <SymbolFundsPanel symbol={symbol} assetType={assetType} />
          </div>
        </DeskBoundBody>
      )}
    </DeskSymbolBinder>
  );
}
