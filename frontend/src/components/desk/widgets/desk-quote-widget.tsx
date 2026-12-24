"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChangeAbs, ChangePct, PriceText } from "@/components/market/price";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";
import { displayName } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

export function DeskQuoteWidget({ widget, onChangeSymbol }: Props) {
  const t = useTranslations("desk");
  const locale = useLocale();

  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <QuoteBody
          symbol={symbol}
          assetType={assetType}
          locale={locale}
          openPicker={openPicker}
          labels={{
            loading: t("loading"),
            quoteEmpty: t("quoteEmpty"),
            open: t("open"),
            high: t("high"),
            low: t("low"),
            prevClose: t("prevClose"),
          }}
        />
      )}
    </DeskSymbolBinder>
  );
}

function QuoteBody({
  symbol,
  assetType,
  locale,
  openPicker,
  labels,
}: {
  symbol: string;
  assetType: AssetType;
  locale: string;
  openPicker: () => void;
  labels: {
    loading: string;
    quoteEmpty: string;
    open: string;
    high: string;
    low: string;
    prevClose: string;
  };
}) {
  const quoteQuery = useSymbolQuote(symbol, assetType, {
    refetchInterval: 15_000,
  });
  const quote = quoteQuery.data?.quote ?? null;
  const name = displayName(
    symbol,
    assetType,
    quote?.nameZh ?? quote?.name,
    locale,
  );

  return (
    <DeskBoundBody openPicker={openPicker}>
      <div className="qt-scroll h-full overflow-y-auto px-3 pb-3 pt-7">
        {name ? (
          <p className="truncate text-[11px] text-[var(--muted)]">{name}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          {quoteQuery.isFetching && !quote ? (
            <span className="text-[12px] text-[var(--muted)]">
              {labels.loading}
            </span>
          ) : quote ? (
            <>
              <span className="text-[22px] font-semibold leading-none">
                <PriceText value={quote.price} change={quote.change} />
              </span>
              <ChangeAbs value={quote.change} />
              <ChangePct value={quote.percentChange} />
            </>
          ) : (
            <span className="text-[12px] text-[var(--muted)]">
              {labels.quoteEmpty}
            </span>
          )}
        </div>
        {quote ? (
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
            {(
              [
                [labels.open, quote.open],
                [labels.high, quote.high],
                [labels.low, quote.low],
                [labels.prevClose, quote.previousClose],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-2 border-b border-[var(--border)] py-1"
              >
                <dt className="text-[var(--muted)]">{label}</dt>
                <dd className="tabular-nums">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </DeskBoundBody>
  );
}
