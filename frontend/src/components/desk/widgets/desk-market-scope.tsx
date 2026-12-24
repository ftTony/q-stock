"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DeskGhostChip, DeskToolbar } from "@/components/desk/desk-chrome";
import type { AssetType } from "@/lib/types";

const MARKETS: Exclude<AssetType, "crypto">[] = ["stock", "hk", "cn"];

type Props = {
  value: Exclude<AssetType, "crypto">;
  onChange: (next: Exclude<AssetType, "crypto">) => void;
  /** Extra chips on the same strip (e.g. screener presets). */
  trailing?: ReactNode;
};

/** Compact US / HK / CN scope — same chip language as chart resolution. */
export function DeskMarketScope({ value, onChange, trailing }: Props) {
  const t = useTranslations("market");
  const label = (m: Exclude<AssetType, "crypto">) =>
    m === "stock" ? t("stocks") : m === "hk" ? t("hk") : t("cn");

  return (
    <DeskToolbar>
      {MARKETS.map((m) => (
        <DeskGhostChip
          key={m}
          active={m === value}
          onClick={() => onChange(m)}
        >
          {label(m)}
        </DeskGhostChip>
      ))}
      {trailing ? (
        <>
          <span
            className="mx-0.5 h-3 w-px shrink-0 bg-[var(--border)]"
            aria-hidden
          />
          {trailing}
        </>
      ) : null}
    </DeskToolbar>
  );
}

export function resolveDeskMarket(
  assetType: AssetType | undefined,
): Exclude<AssetType, "crypto"> {
  if (assetType === "hk" || assetType === "cn") return assetType;
  return "stock";
}
