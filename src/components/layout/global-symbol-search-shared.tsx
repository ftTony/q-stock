import { Skel } from "@/components/ui/panel-skeleton";
import type { AssetType } from "@/lib/types";

export const EMPTY_WATCHED: ReadonlySet<string> = new Set();

export const SEARCH_MARKETS: AssetType[] = ["stock", "hk", "cn", "crypto"];

export type SearchHit = {
  symbol: string;
  description: string;
  assetType: AssetType;
};

/** Stable short market tags after the name — matches prior quote-bar habit. */
export function marketTag(id: AssetType): string {
  if (id === "stock") return "US";
  if (id === "hk") return "HK";
  if (id === "cn") return "CN";
  return "CRYPTO";
}

/** Sharp market chip — color-coded like quote search UIs, project 直角. */
export function marketBadgeClass(id: AssetType): string {
  const base =
    "inline-flex h-4 shrink-0 items-center justify-center px-1 text-[9px] font-semibold uppercase leading-none tracking-wide text-white";
  if (id === "stock") return `${base} min-w-[1.5rem] bg-[var(--brand)]`;
  if (id === "hk") return `${base} min-w-[1.5rem] bg-[#0f766e]`;
  if (id === "cn") return `${base} min-w-[1.5rem] bg-[#b91c1c]`;
  return `${base} min-w-[2.4rem] bg-[#b45309]`;
}

export function MarketBadge({
  assetType,
  className = "",
}: {
  assetType: AssetType;
  className?: string;
}) {
  return (
    <span className={`${marketBadgeClass(assetType)} ${className}`}>
      {marketTag(assetType)}
    </span>
  );
}

export function SearchSpinner({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      className={`shrink-0 animate-spin text-[var(--muted)] ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M12 2a10 10 0 0 1 10 10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SearchResultSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <ul className="space-y-0 py-1" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-2 px-3 py-[6px]">
          <Skel className="h-4 w-6 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            <Skel className="h-2.5 w-12" />
            <Skel
              className="h-2"
              style={{ maxWidth: i % 2 === 0 ? "70%" : "48%" }}
            />
          </div>
          <Skel className="h-2.5 w-2.5 shrink-0" />
        </li>
      ))}
    </ul>
  );
}

export function SearchGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}
