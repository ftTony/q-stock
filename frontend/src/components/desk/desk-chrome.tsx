import type { ReactNode } from "react";

/** Flat chip — no qt-btn border box (desk density). */
export function DeskGhostChip({
  active,
  children,
  onClick,
  disabled,
  title,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`inline-flex h-6 min-w-[1.35rem] items-center justify-center px-1.5 text-[11px] leading-none tracking-[-0.12px] tabular-nums transition disabled:opacity-40 ${
        active
          ? "font-semibold text-[var(--brand-text,var(--brand))]"
          : "font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      {children}
    </button>
  );
}

/** Hairline tool strip under widget frame title — chips only, no fills. */
export function DeskToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-[var(--border)] px-2 py-0.5">
      {children}
    </div>
  );
}

/** Centered empty / loading copy inside a desk widget. */
export function DeskWidgetStatus({ children }: { children: ReactNode }) {
  return (
    <p className="flex flex-1 items-center justify-center px-3 py-6 text-center text-[12px] text-[var(--muted)]">
      {children}
    </p>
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
