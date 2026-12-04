"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { useCompanyProfile } from "@/hooks/query/use-company-profile";
import type { AssetType } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
  /**
   * Outer box in px. Default 16 — matches 12px tab type in a 40px topbar
   * (optical ~cap-height, not smaller than the glyph).
   */
  size?: number;
  className?: string;
};

/**
 * Tiny company mark for recent tabs / dense chrome.
 * Falls back to the first letter; crypto skips the company fetch.
 *
 * UI: fixed square + shared inset so full-bleed vs letterboxed logos
 * (and letter fallback) read the same optical size.
 */
export function SymbolLogoMark({
  symbol,
  assetType,
  size = 16,
  className = "",
}: Props) {
  const locale = useLocale();
  const [failed, setFailed] = useState(false);
  const companyQuery = useCompanyProfile(symbol, assetType, locale, {
    enabled: assetType !== "crypto",
  });
  const logoUrl = companyQuery.data?.profile?.logo?.trim() || "";
  const showLogo = Boolean(logoUrl) && !failed;
  const letter = (symbol.trim()[0] || "?").toUpperCase();
  // 2px inset inside the border — keeps edge-to-edge CDN logos from looking larger.
  const inset = size >= 16 ? 2 : 1;

  useEffect(() => {
    setFailed(false);
  }, [symbol, assetType, logoUrl]);

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {showLogo ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote broker/Finnhub logos
        <img
          key={logoUrl}
          src={logoUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="box-border object-contain"
          style={{
            width: size - inset * 2,
            height: size - inset * 2,
          }}
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className="font-semibold leading-none tabular-nums text-[var(--muted)]"
          style={{ fontSize: Math.max(9, Math.round(size * 0.625)) }}
        >
          {letter}
        </span>
      )}
    </span>
  );
}
