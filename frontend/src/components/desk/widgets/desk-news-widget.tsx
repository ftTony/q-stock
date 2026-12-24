"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { DeskBoundBody } from "@/components/desk/widgets/desk-bound-body";
import { DeskSymbolBinder } from "@/components/desk/widgets/desk-symbol-binder";
import { fetchJson } from "@/lib/query/fetch-json";
import type { AssetType } from "@/lib/types";
import type { DeskWidget } from "@/lib/desk/types";

type NewsRow = {
  headline?: string;
  title?: string;
  url?: string;
  source?: string;
  datetime?: number;
  publishedAt?: string | number;
};

type Props = {
  widget: DeskWidget;
  onChangeSymbol: (symbol: string, assetType: AssetType) => void;
};

export function DeskNewsWidget({ widget, onChangeSymbol }: Props) {
  const t = useTranslations("desk");
  const locale = useLocale();

  return (
    <DeskSymbolBinder widget={widget} onChangeSymbol={onChangeSymbol}>
      {({ symbol, assetType, openPicker }) => (
        <NewsBody
          symbol={symbol}
          assetType={assetType}
          locale={locale}
          openPicker={openPicker}
          emptyLabel={t("newsEmpty")}
          loadingLabel={t("loading")}
        />
      )}
    </DeskSymbolBinder>
  );
}

function NewsBody({
  symbol,
  assetType,
  locale,
  openPicker,
  emptyLabel,
  loadingLabel,
}: {
  symbol: string;
  assetType: AssetType;
  locale: string;
  openPicker: () => void;
  emptyLabel: string;
  loadingLabel: string;
}) {
  const query = useQuery({
    queryKey: ["desk", "news", assetType, symbol, locale] as const,
    staleTime: 60_000,
    queryFn: () =>
      fetchJson<{ news?: NewsRow[] }>(
        `/api/news?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}&locale=${encodeURIComponent(locale)}&limit=24`,
      ),
  });
  const rows = (query.data?.news ?? []).filter(
    (n) => (n.headline ?? n.title)?.trim(),
  );

  return (
    <DeskBoundBody openPicker={openPicker}>
      <div className="qt-scroll h-full overflow-y-auto pt-6">
        {query.isLoading ? (
          <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
            {loadingLabel}
          </p>
        ) : rows.length === 0 ? (
          <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
            {emptyLabel}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {rows.map((row, i) => {
              const title = (row.headline ?? row.title ?? "").trim();
              const key = `${row.url ?? title}-${i}`;
              const when = formatWhen(row.datetime ?? row.publishedAt);
              const inner = (
                <div className="px-3 py-2.5">
                  <p className="text-[12px] font-medium leading-snug tracking-[-0.12px]">
                    {title}
                  </p>
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    {[row.source, when].filter(Boolean).join(" · ")}
                  </p>
                </div>
              );
              return (
                <li key={key}>
                  {row.url ? (
                    <a
                      href={row.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-inherit no-underline hover:bg-black/[0.03]"
                    >
                      {inner}
                    </a>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DeskBoundBody>
  );
}

function formatWhen(raw: string | number | undefined): string {
  if (raw == null || raw === "") return "";
  const ms =
    typeof raw === "number"
      ? raw < 1e12
        ? raw * 1000
        : raw
      : Date.parse(raw);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
