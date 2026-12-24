"use client";

/** Ghost ✕ for rail tool headers — no box, no fill, muted stroke. */
export function SymbolRailCloseButton({
  label,
  onClose,
}: {
  label: string;
  onClose: () => void;
}) {
  return (
    <button
      type="button"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none border-0 bg-transparent p-0 text-[var(--muted)] shadow-none outline-none transition-colors hover:bg-transparent hover:text-[var(--foreground)] focus-visible:text-[var(--foreground)]"
      aria-label={label}
      title={label}
      onClick={onClose}
    >
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        aria-hidden
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
