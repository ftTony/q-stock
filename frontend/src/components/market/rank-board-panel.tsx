"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { ChangeAbs, ChangePct, PriceText } from "@/components/market/price";
import { IconHeart } from "@/components/ui/icon-heart";
import { displayName } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";
import type { RankQuote } from "@/components/market/markets-types";

function pricePrefix(assetType: AssetType): string {
  if (assetType === "hk") return "HK$";
  if (assetType === "cn") return "¥";
  if (assetType === "crypto") return "";
  return "$";
}

export function RankBoardPanel({
  title,
  items,
  loading,
  watched,
  onToggleWatch,
  t,
  framed = true,
  /** Desk embed: denser type, no uppercase, no watch/alert column. */
  variant = "default",
  className,
}: {
  title: string;
  items: RankQuote[];
  loading: boolean;
  watched: Set<string>;
  onToggleWatch: (symbol: string, assetType: AssetType) => void;
  t: ReturnType<typeof useTranslations<"market">>;
  /** When false, parent provides the panel chrome (e.g. 3-up strip). */
  framed?: boolean;
  variant?: "default" | "desk";
  className?: string;
}) {
  const desk = variant === "desk";
  const colSpan = desk ? 4 : 5;
  const cellY = desk ? "py-1.5" : "py-2.5";
  const thY = desk ? "py-1.5" : "py-2";
  const body = (
    <>
      {title ? (
        <div
          className={`flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 ${
            desk ? "py-1.5" : "py-2.5"
          }`}
        >
          <h3
            className={`min-w-0 font-semibold text-[var(--foreground)] ${
              desk ? "text-[11px]" : "text-[13px]"
            }`}
          >
            {title}
          </h3>
        </div>
      ) : null}
      <div className="overflow-x-auto qt-scroll">
        <table
          className={`w-full min-w-[280px] ${desk ? "text-[12px]" : "text-sm"}`}
        >
          <thead>
            <tr
              className={`border-b border-[var(--border)] text-left text-[10px] text-[var(--muted)] ${
                desk ? "" : "tracking-wider uppercase"
              }`}
            >
              <th className={`px-3 ${thY} font-medium`}>{t("symbol")}</th>
              <th className={`px-2 ${thY} text-right font-medium`}>
                {t("price")}
              </th>
              <th className={`px-2 ${thY} text-right font-medium`}>
                {t("changeAmt")}
              </th>
              <th className={`px-2 ${thY} text-right font-medium`}>
                {t("change")}
              </th>
              {!desk ? (
                <th className={`px-3 ${thY} text-right font-medium`}>
                  {t("actions")}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {loading &&
              items.length === 0 &&
              Array.from({ length: desk ? 5 : 7 }).map((_, i) => (
                <tr
                  key={`sk-${i}`}
                  className="border-b border-[var(--border)]/70 last:border-0"
                >
                  <td className={`px-3 ${cellY}`}>
                    <span className="space-y-1">
                      <span className="block h-3 w-12 animate-pulse bg-[var(--surface-2)]" />
                      <span className="block h-2.5 w-20 animate-pulse bg-[var(--surface-2)]" />
                    </span>
                  </td>
                  <td className={`px-2 ${cellY} text-right`}>
                    <span className="inline-block h-3.5 w-12 animate-pulse bg-[var(--surface-2)]" />
                  </td>
                  <td className={`px-2 ${cellY} text-right`}>
                    <span className="inline-block h-3.5 w-10 animate-pulse bg-[var(--surface-2)]" />
                  </td>
                  <td className={`px-2 ${cellY} text-right`}>
                    <span className="inline-block h-3.5 w-10 animate-pulse bg-[var(--surface-2)]" />
                  </td>
                  {!desk ? (
                    <td className={`px-3 ${cellY} text-right`}>
                      <span className="inline-block h-3.5 w-10 animate-pulse bg-[var(--surface-2)]" />
                    </td>
                  ) : null}
                </tr>
              ))}
            {items.map((item) => {
              const watchKey = `${item.assetType}:${item.symbol}`;
              const isWatched = watched.has(watchKey);
              return (
                <tr
                  key={`${title}-${item.symbol}`}
                  className={`border-b border-[var(--border)]/70 last:border-0 hover:bg-black/[0.02] ${
                    loading ? "opacity-60" : ""
                  }`}
                >
                  <td className={`px-3 ${cellY}`}>
                    <Link
                      href={`/symbol/${item.assetType}/${item.symbol}`}
                      className="min-w-0 no-underline"
                    >
                      <span
                        className={`block truncate font-semibold ${
                          desk ? "text-[12px]" : "text-[13px] tracking-wide"
                        }`}
                      >
                        {item.symbol}
                      </span>
                      <span className="block truncate text-[10px] text-[var(--muted)]">
                        {item.name ||
                          displayName(item.symbol, item.assetType)}
                      </span>
                    </Link>
                  </td>
                  <td
                    className={`whitespace-nowrap px-2 ${cellY} text-right font-medium tabular-nums ${
                      desk ? "text-[12px]" : "text-[13px]"
                    }`}
                  >
                    <Link
                      href={`/symbol/${item.assetType}/${item.symbol}`}
                      className="no-underline"
                    >
                      {pricePrefix(item.assetType)}
                      <PriceText
                        value={item.price}
                        change={item.percentChange}
                      />
                    </Link>
                  </td>
                  <td
                    className={`whitespace-nowrap px-2 ${cellY} text-right tabular-nums ${
                      desk ? "text-[12px]" : "text-[13px]"
                    }`}
                  >
                    <Link
                      href={`/symbol/${item.assetType}/${item.symbol}`}
                      className="no-underline"
                    >
                      <ChangeAbs value={item.change} />
                    </Link>
                  </td>
                  <td
                    className={`whitespace-nowrap px-2 ${cellY} text-right tabular-nums ${
                      desk ? "text-[12px]" : "text-[13px]"
                    }`}
                  >
                    <Link
                      href={`/symbol/${item.assetType}/${item.symbol}`}
                      className="no-underline"
                    >
                      <ChangePct value={item.percentChange} />
                    </Link>
                  </td>
                  {!desk ? (
                    <td className={`px-3 ${cellY}`}>
                      <div className="flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
                            isWatched
                              ? "text-[var(--brand-text)]"
                              : "text-[var(--muted)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--foreground)]"
                          }`}
                          title={isWatched ? t("remove") : t("addWatch")}
                          aria-label={isWatched ? t("remove") : t("addWatch")}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void onToggleWatch(item.symbol, item.assetType);
                          }}
                        >
                          <IconHeart
                            filled={isWatched}
                            className="h-3.5 w-3.5"
                          />
                        </button>
                        <Link
                          href={`/alerts?symbol=${item.symbol}&assetType=${item.assetType}`}
                          className="qt-btn qt-btn-ghost inline-flex h-7 items-center px-2 text-[11px] font-medium leading-none"
                        >
                          {t("alert")}
                        </Link>
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
            {!loading && items.length === 0 && (
              <tr>
                <td
                  colSpan={colSpan}
                  className="px-3 py-8 text-center text-[12px] text-[var(--muted)]"
                >
                  {t("unavailable")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );

  if (!framed) {
    return <div className={`min-w-0 ${className ?? ""}`}>{body}</div>;
  }
  return (
    <div className={`qt-panel overflow-hidden ${className ?? ""}`}>{body}</div>
  );
}
