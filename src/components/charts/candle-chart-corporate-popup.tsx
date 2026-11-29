"use client";

/**
 * Futu-style corporate-action popup shown when hovering a gold coin on the
 * K-line X-axis. Lists every action clustered around the hovered date as
 * "权益资料变动" + "date  detail", with the hovered row underlined.
 */

export type CorporatePopupRow = {
  id: string;
  dateText: string;
  actionText: string;
};

export type CorporatePopupState = {
  /** Shell-relative left edge for the card. */
  left: number;
  rows: CorporatePopupRow[];
  /** Marker id currently under the pointer — underlined in the card. */
  activeId: string;
};

export function CorporateActionPopup({
  popup,
  title,
  shellWidth,
}: {
  popup: CorporatePopupState;
  title: string;
  shellWidth: number;
}) {
  if (!popup.rows.length) return null;
  // Keep the card inside the chart: 260px wide, 12px gutter.
  const cardWidth = 260;
  const left = Math.max(
    12,
    Math.min(Math.round(popup.left - cardWidth / 2), shellWidth - cardWidth - 12),
  );
  return (
    <div
      className="pointer-events-none absolute bottom-9 z-30 border border-[var(--border)] bg-[var(--panel)] px-3 py-2 shadow-xl"
      style={{ left }}
    >
      {popup.rows.map((row) => {
        const active = row.id === popup.activeId;
        return (
          <div key={row.id} className="py-1">
            <div className="text-[11px] font-semibold text-[var(--foreground)]">
              {title}
            </div>
            <div className="mt-0.5 flex items-baseline gap-3 whitespace-nowrap text-[11px] leading-4">
              <span className="shrink-0 text-[var(--muted)]">{row.dateText}</span>
              <span
                className={
                  active
                    ? "font-semibold text-[var(--foreground)] underline decoration-[var(--up)] decoration-2 underline-offset-4"
                    : "text-[var(--foreground)]"
                }
              >
                {row.actionText}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
