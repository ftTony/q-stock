"use client";

import { useTranslations } from "next-intl";
import type { AssetType } from "@/lib/types";

const MARKETS: Exclude<AssetType, "crypto">[] = ["stock", "hk", "cn"];

type Props = {
  value: Exclude<AssetType, "crypto">;
  onChange: (next: Exclude<AssetType, "crypto">) => void;
};

/** Compact US / HK / CN scope for market desk widgets (no crypto plates). */
export function DeskMarketScope({ value, onChange }: Props) {
  const t = useTranslations("market");
  const label = (m: Exclude<AssetType, "crypto">) =>
    m === "stock" ? t("stocks") : m === "hk" ? t("hk") : t("cn");

  return (
    <div className="flex shrink-0 items-center gap-0.5 border-b border-[var(--border)] px-2 py-1">
      {MARKETS.map((m) => {
        const active = m === value;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            className={`h-6 px-2 text-[11px] font-medium leading-none tracking-[-0.12px] transition ${
              active
                ? "bg-[color-mix(in_srgb,var(--brand-focus)_14%,transparent)] text-[var(--foreground)]"
                : "text-[var(--muted)] hover:bg-black/[0.04] hover:text-[var(--foreground)]"
            }`}
          >
            {label(m)}
          </button>
        );
      })}
    </div>
  );
}

export function resolveDeskMarket(
  assetType: AssetType | undefined,
): Exclude<AssetType, "crypto"> {
  if (assetType === "hk" || assetType === "cn") return assetType;
  return "stock";
}
