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
  if (id === "stock") return "us";
  if (id === "hk") return "hk";
  if (id === "cn") return "cn";
  return "crypto";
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
        <li key={i} className="flex items-center gap-2 px-3 py-2">
          <Skel className="h-3 w-6 shrink-0" />
          <Skel className="h-3 w-12 shrink-0" />
          <Skel
            className="h-3 flex-1"
            style={{ maxWidth: i % 2 === 0 ? "70%" : "48%" }}
          />
          <Skel className="h-3 w-3 shrink-0" />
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
