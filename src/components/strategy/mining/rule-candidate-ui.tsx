import type { ReactNode } from "react";

export const MINING_FIELD =
  "qt-input box-border h-8 w-full px-2.5 text-[12px] leading-none";
export const MINING_AREA =
  "qt-input box-border min-h-[3.25rem] w-full resize-y px-2.5 py-2 text-[12px] leading-snug";
/** Compact numeric field — hide browser steppers (match strategy rule editors). */
export const MINING_NUM =
  "qt-input box-border h-8 w-full px-2.5 text-[12px] leading-none tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

export function fmtMiningNum(n: number | null | undefined, digits = 3) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(digits);
}

export function MiningSectionTitle({ children }: { children: ReactNode }) {
  return (
    <div className="border-b border-[var(--border)] px-3 py-2 text-[11px] font-medium text-[var(--muted)]">
      {children}
    </div>
  );
}

export function MiningFieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="mb-1 block text-[11px] text-[var(--muted)]">{children}</span>
  );
}
