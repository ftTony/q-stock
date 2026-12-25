import type { ReactNode } from "react";

/** Shared empty-state line art for symbol docks / rails (brand-tint stroke). */

const svgClass = "h-14 w-auto text-[var(--brand)]";

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 160 100" className={svgClass} aria-hidden>
      {children}
    </svg>
  );
}

export function EmptyNewsArt() {
  return (
    <Frame>
      <rect
        x="36"
        y="14"
        width="88"
        height="72"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M48 30h64M48 42h48M48 54h56M48 66h36"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.55"
      />
    </Frame>
  );
}

export function EmptyWatchlistArt() {
  return (
    <Frame>
      <rect
        x="32"
        y="18"
        width="96"
        height="64"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M48 36h40M48 50h56M48 64h32"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.45"
      />
      <path
        d="M118 34l4 8 9 1-6.5 6 1.5 9-8-4.5L110 58l1.5-9L105 43l9-1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="miter"
        opacity="0.7"
      />
    </Frame>
  );
}

export function EmptyReviewArt() {
  return (
    <Frame>
      <rect
        x="28"
        y="16"
        width="104"
        height="68"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M44 52h16M68 40h16M92 58h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.45"
      />
      <path
        d="M44 52V36M68 40V28M92 58V44"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.7"
      />
    </Frame>
  );
}

export function EmptyChartArt() {
  return (
    <Frame>
      <rect
        x="24"
        y="16"
        width="112"
        height="68"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M36 64l18-14 16 8 22-22 18 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        strokeLinejoin="miter"
        opacity="0.65"
      />
    </Frame>
  );
}

export function EmptyDepthArt() {
  return (
    <Frame>
      <rect
        x="28"
        y="18"
        width="48"
        height="64"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <rect
        x="84"
        y="18"
        width="48"
        height="64"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M36 30h32M36 42h24M36 54h28M36 66h18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.45"
      />
      <path
        d="M92 30h32M92 42h24M92 54h28M92 66h18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.7"
      />
    </Frame>
  );
}

export function EmptyHistoryArt() {
  return (
    <Frame>
      <rect
        x="34"
        y="14"
        width="92"
        height="72"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M48 32h64M48 46h48M48 60h56"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.5"
      />
      <circle cx="52" cy="32" r="2.5" fill="currentColor" opacity="0.55" />
      <circle cx="52" cy="46" r="2.5" fill="currentColor" opacity="0.55" />
      <circle cx="52" cy="60" r="2.5" fill="currentColor" opacity="0.55" />
    </Frame>
  );
}

/** Calendar grid for IPO / event empty states. */
export function EmptyCalendarArt() {
  return (
    <Frame>
      <rect
        x="36"
        y="18"
        width="88"
        height="68"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M36 36h88M58 18v12M102 18v12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
        opacity="0.4"
      />
      <path
        d="M48 48h10M70 48h10M92 48h10M48 62h10M70 62h10M92 62h10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.5"
      />
    </Frame>
  );
}

/** Spreadsheet / statement placeholder for 资产负债 & 现金流 empty states. */
export function EmptyStatementArt() {
  return (
    <Frame>
      <rect
        x="28"
        y="14"
        width="104"
        height="72"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <path
        d="M28 32h104M52 14v72M88 14v72"
        stroke="currentColor"
        strokeWidth="1.25"
        opacity="0.28"
      />
      <path
        d="M36 24h10M60 24h20M96 24h28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.4"
      />
      <path
        d="M36 44h10M60 44h18M96 44h22M36 56h10M60 56h14M96 56h26M36 68h10M60 68h20M96 68h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.55"
      />
    </Frame>
  );
}

export type EmptyArtKind =
  | "news"
  | "watchlist"
  | "review"
  | "chart"
  | "depth"
  | "history"
  | "statement"
  | "calendar";

function Art({ kind }: { kind: EmptyArtKind }) {
  switch (kind) {
    case "news":
      return <EmptyNewsArt />;
    case "watchlist":
      return <EmptyWatchlistArt />;
    case "review":
      return <EmptyReviewArt />;
    case "chart":
      return <EmptyChartArt />;
    case "depth":
      return <EmptyDepthArt />;
    case "history":
      return <EmptyHistoryArt />;
    case "statement":
      return <EmptyStatementArt />;
    case "calendar":
      return <EmptyCalendarArt />;
  }
}

export function EmptyStateBlock({
  label,
  art,
  children,
  compact,
}: {
  label: string;
  art: EmptyArtKind;
  children?: ReactNode;
  /** Shorter min-height for nested rail / drawer sections. */
  compact?: boolean;
}) {
  return (
    <div
      className={`flex w-full flex-col items-center justify-center gap-2.5 px-4 text-center ${
        compact
          ? "min-h-[10rem] py-6"
          : "min-h-[min(56vh,24rem)] flex-1 py-12"
      }`}
    >
      <Art kind={art} />
      {/*
        Compact empties match list meta / captions (12px); full-page empties
        stay at body muted 13px — same as other panels, not display type.
      */}
      <p
        className={`max-w-[16rem] leading-relaxed tracking-[-0.08px] text-[var(--muted)] ${
          compact ? "text-[12px]" : "text-[13px]"
        }`}
      >
        {label}
      </p>
      {children}
    </div>
  );
}
