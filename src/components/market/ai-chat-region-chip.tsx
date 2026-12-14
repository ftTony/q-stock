"use client";

type Props = {
  onClear: () => void;
  onRead?: () => void;
  selecting?: boolean;
  labels: {
    chip: string;
    clear: string;
    read: string;
  };
};

/** Attached chart-region chip above the Ask composer. */
export function AiChatRegionChip({
  onClear,
  onRead,
  selecting,
  labels,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-0.5 pb-1.5">
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-sm border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[11px] text-[var(--foreground)]">
        <span className="min-w-0 truncate">{labels.chip}</span>
        <button
          type="button"
          className="shrink-0 text-[var(--muted)] hover:text-[var(--foreground)]"
          onClick={onClear}
          disabled={selecting}
        >
          {labels.clear}
        </button>
      </span>
      {onRead ? (
        <button
          type="button"
          className="qt-btn-ghost shrink-0 px-2 py-1 text-[11px]"
          onClick={onRead}
          disabled={selecting}
        >
          {labels.read}
        </button>
      ) : null}
    </div>
  );
}
