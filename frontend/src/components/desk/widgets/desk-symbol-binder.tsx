"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  DeskGhostChip,
  DeskTextAction,
} from "@/components/desk/desk-chrome";
import { SymbolSearchField } from "@/components/ui/symbol-search-field";
import type { AssetType, SearchResult } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
  children: (ctx: {
    symbol: string;
    assetType: AssetType;
    openPicker: () => void;
  }) => ReactNode;
};

/** Pick/replace shell — no second full-width toolbar when bound. */
export function DeskSymbolBinder({
  widget,
  onChangeSymbol,
  children,
}: Props) {
  const t = useTranslations("desk");
  const tMarket = useTranslations("market");
  const [picking, setPicking] = useState(!widget.symbol);
  const [draft, setDraft] = useState("");
  const [searchType, setSearchType] = useState<AssetType>(
    widget.assetType ?? "stock",
  );

  const symbol = widget.symbol ?? "";
  const assetType = widget.assetType ?? "stock";

  if (picking || !symbol) {
    return (
      <div className="flex h-full flex-col gap-2 p-2.5">
        <div className="flex flex-wrap items-center gap-0.5">
          {(
            [
              ["stock", tMarket("stocks")],
              ["hk", tMarket("hk")],
              ["cn", tMarket("cn")],
              ["crypto", tMarket("crypto")],
            ] as const
          ).map(([value, label]) => (
            <DeskGhostChip
              key={value}
              active={searchType === value}
              onClick={() => setSearchType(value)}
            >
              {label}
            </DeskGhostChip>
          ))}
        </div>
        <SymbolSearchField
          value={draft}
          assetType={searchType}
          onChange={setDraft}
          onSelect={(r: SearchResult) => {
            onChangeSymbol(r.symbol.toUpperCase(), r.assetType);
            setPicking(false);
            setDraft("");
          }}
          label={t("pickSymbol")}
          placeholder={t("searchPlaceholder")}
          className="w-full [&_label>span]:text-[11px] [&_input]:mt-0.5 [&_input]:py-1.5"
        />
        {symbol ? (
          <DeskTextAction onClick={() => setPicking(false)}>
            {t("cancel")}
          </DeskTextAction>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {children({
        symbol,
        assetType,
        openPicker: () => setPicking(true),
      })}
    </>
  );
}
