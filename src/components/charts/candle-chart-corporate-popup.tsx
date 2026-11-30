"use client";

/**
 * Corporate-action tip on the K-line X-axis coin hover.
 * Content-sized card; title muted; date above detail for scan.
 */

export type CorporatePopupRow = {
  id: string;
  dateText: string;
  actionText: string;
};

export type CorporatePopupState = {
  /** Shell-relative X of the hovered coin (center). */
  left: number;
  rows: CorporatePopupRow[];
  /** Marker id currently under the pointer. */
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

  const gutter = 12;
  // Keep tip on-screen: pin near edges instead of centering off-canvas.
  const raw = popup.left;
  const nearLeft = raw < gutter + 80;
  const nearRight = raw > shellWidth - gutter - 80;
  const left = nearLeft
    ? gutter
    : nearRight
      ? Math.max(gutter, shellWidth - gutter)
      : raw;
  const transform = nearLeft
    ? "none"
    : nearRight
      ? "translateX(-100%)"
      : "translateX(-50%)";
  const multi = popup.rows.length > 1;

  return (
    <div
      className="pointer-events-none absolute bottom-9 z-30 max-w-[min(280px,calc(100%-24px))] border border-[var(--border)] bg-[var(--panel)] shadow-[0_4px_16px_rgba(15,23,42,0.08)]"
      style={{ left, transform, width: "max-content" }}
    >
      <div className="border-b border-[var(--border)] px-2.5 py-1.5">
        <div className="text-[10px] font-medium tracking-tight text-[var(--muted)]">
          {title}
        </div>
      </div>
      <ul className="px-2.5 py-1.5">
        {popup.rows.map((row) => {
          const active = multi && row.id === popup.activeId;
          return (
            <li
              key={row.id}
              className={`flex flex-col gap-0.5 py-1 first:pt-0 last:pb-0 ${
                multi ? "border-b border-[var(--border)] last:border-b-0" : ""
              } ${
                active
                  ? "-mx-1 bg-[color-mix(in_srgb,var(--brand)_8%,transparent)] px-1"
                  : ""
              }`}
            >
              <span className="text-[10px] tabular-nums leading-none text-[var(--muted)]">
                {row.dateText}
              </span>
              <span
                className={`text-[12px] leading-snug text-[var(--foreground)] ${
                  active ? "font-medium" : "font-normal"
                }`}
              >
                {row.actionText}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
