"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { CompanyProfilePanel } from "@/components/market/company-panel";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import { useCompanyProfile } from "@/hooks/query/use-company-profile";
import { useSymbolQuote } from "@/hooks/query/use-symbol-quote";
import { formatNumber } from "@/lib/format-number";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

export function DeskFundamentalsWidget({ widget, onChangeSymbol }: Props) {
  const t = useTranslations("desk");
  const locale = useLocale();

  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <FundamentalsBody
          symbol={symbol}
          assetType={assetType}
          locale={locale}
          openPicker={openPicker}
          openLabel={t("openSymbol")}
          labels={{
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

function FundamentalsBody({
  symbol,
  assetType,
  locale,
  openPicker,
  openLabel,
  labels,
}: {
  symbol: string;
  assetType: AssetType;
  locale: string;
  openPicker: () => void;
  openLabel: string;
  labels: {
    open: string;
    high: string;
    low: string;
    prevClose: string;
  };
}) {
  const companyQuery = useCompanyProfile(symbol, assetType, locale);
  const quoteQuery = useSymbolQuote(symbol, assetType, {
    refetchInterval: 30_000,
  });
  const quote = quoteQuery.data?.quote ?? null;
  const profile = companyQuery.data?.profile ?? null;

  return (
    <DeskBoundBody
      openPicker={openPicker}
      toolbar={
        <Link
          href={`/symbol/${assetType}/${encodeURIComponent(symbol)}`}
          className="inline-flex h-6 items-center px-1.5 text-[11px] font-medium text-[var(--muted)] no-underline transition hover:text-[var(--foreground)]"
        >
          {openLabel}
        </Link>
      }
    >
      <div className="qt-scroll h-full overflow-y-auto p-3">
        {quote ? (
          <dl className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-b border-[var(--border)] pb-3 text-[11px]">
            {(
              [
                [labels.open, quote.open],
                [labels.high, quote.high],
                [labels.low, quote.low],
                [labels.prevClose, quote.previousClose],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">{label}</dt>
                <dd className="tabular-nums">
                  {value
                    ? formatNumber(value, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })
                    : "—"}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <CompanyProfilePanel
          profile={profile}
          density="stack"
          loading={companyQuery.isLoading}
        />
      </div>
    </DeskBoundBody>
  );
}
