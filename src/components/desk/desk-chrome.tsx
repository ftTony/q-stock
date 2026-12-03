import type { ReactNode } from "react";

/** Flat chip — no qt-btn border box (desk density). */
export function DeskGhostChip({
  active,
  children,
  onClick,
  disabled,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-6 min-w-[1.35rem] items-center justify-center px-1.5 text-[11px] leading-none tabular-nums transition disabled:opacity-40 ${
        active
          ? "font-semibold text-[var(--brand-text,var(--brand))]"
          : "font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      {children}
    </button>
  );
}

/** Text action for widget chrome (更换 / 个股). */
export function DeskTextAction({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-6 shrink-0 items-center px-1.5 text-[11px] font-medium leading-none text-[var(--muted)] transition hover:text-[var(--foreground)] disabled:opacity-40"
    >
      {children}
    </button>
  );
}
