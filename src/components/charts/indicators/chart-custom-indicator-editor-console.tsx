"use client";

type Props = {
  title: string;
  closeLabel: string;
  message: string | null;
  tone: "ok" | "error" | "muted";
  onClose: () => void;
};

/** Bottom console strip — validation / apply feedback (reference-site IA). */
export function ChartCustomIndicatorEditorConsole({
  title,
  closeLabel,
  message,
  tone,
  onClose,
}: Props) {
  const toneClass =
    tone === "ok"
      ? "text-[var(--success,var(--brand-text))]"
      : tone === "error"
        ? "text-[var(--danger)]"
        : "text-[var(--muted)]";

  return (
    <div className="flex h-[4.5rem] shrink-0 flex-col border-t border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]">
      <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-2.5">
        <span className="text-[11px] font-medium text-[var(--foreground)]">
          {title}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-6 w-6 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          aria-label={closeLabel}
        >
          <svg
            className="h-3 w-3"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-1.5 qt-scroll">
        {message ? (
          <p className={`font-mono text-[11px] leading-relaxed ${toneClass}`}>
            {message}
          </p>
        ) : (
          <p className="text-[11px] text-[var(--muted)]">—</p>
        )}
      </div>
    </div>
  );
}
