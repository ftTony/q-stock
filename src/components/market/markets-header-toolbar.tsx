"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { AssetType } from "@/lib/types";

type Tab = AssetType;

type Props = {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
};

export function MarketsHeaderToolbar({ tab, onTabChange }: Props) {
  const t = useTranslations("market");
  const tNav = useTranslations("nav");
  const router = useRouter();

  const title =
    tab === "crypto"
      ? t("titleCrypto")
      : tab === "hk"
        ? t("titleHk")
        : tab === "cn"
          ? t("titleCn")
          : t("titleStock");
  const desc =
    tab === "crypto"
      ? t("descCrypto")
      : tab === "hk"
        ? t("descHk")
        : tab === "cn"
          ? t("descCn")
          : t("descStock");

  const headerBtn =
    "qt-btn inline-flex h-8 items-center justify-center px-3 text-[13px] font-medium leading-none";

  return (
    <section className="flex min-w-0 flex-col gap-2 px-3 pt-2 sm:flex-row sm:items-center sm:justify-between lg:gap-3 lg:px-0 lg:pt-0">
      <div className="min-w-0 flex-1 space-y-0.5 lg:space-y-1">
        <h1 className="text-base font-semibold tracking-tight sm:text-xl">
          {title}
        </h1>
        <p className="max-w-2xl text-[12px] leading-snug text-[var(--muted)] sm:text-[13px] sm:leading-relaxed">
          {desc}
        </p>
      </div>

      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:gap-2">
        <SegmentedControl
          value={tab}
          onChange={(key) => {
            onTabChange(key);
            router.replace(
              key === "stock" ? "/markets" : `/markets?list=${key}`,
            );
          }}
          className="h-8 rounded-none border border-[var(--border)] bg-[var(--panel)] p-0.5"
          indicatorClassName="bg-[var(--brand-soft)]"
          activeTextClassName="text-[var(--brand-text)]"
          buttonClassName="h-full px-2.5 text-[11px] font-medium leading-none sm:text-xs"
          options={[
            { value: "stock", label: t("stocks") },
            { value: "hk", label: t("hk") },
            { value: "cn", label: t("cn") },
            { value: "crypto", label: t("crypto") },
          ]}
        />

        <Link href="/watchlist" className={`${headerBtn} qt-btn-ghost`}>
          {tNav("watchlist")}
        </Link>
      </div>
    </section>
  );
}
