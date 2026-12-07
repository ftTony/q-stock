/**
 * Scroll a horizontal tab strip so `tab` sits fully inside the scroller.
 * Prefer this over `scrollIntoView` — the latter can scroll page ancestors
 * and with `inline: "nearest"` leaves the active tab half-clipped when the
 * strip is squeezed (e.g. market-creds prompt at 50% width).
 */
export function ensureRecentTabVisible(
  scroller: HTMLElement,
  tab: HTMLElement,
  opts?: { behavior?: ScrollBehavior; paddingPx?: number },
): void {
  const pad = opts?.paddingPx ?? 8;
  const behavior = opts?.behavior ?? "smooth";
  const sRect = scroller.getBoundingClientRect();
  const tRect = tab.getBoundingClientRect();
  let delta = 0;
  if (tRect.left < sRect.left + pad) {
    delta = tRect.left - sRect.left - pad;
  } else if (tRect.right > sRect.right - pad) {
    delta = tRect.right - sRect.right + pad;
  }
  if (delta === 0) return;
  const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  const next = Math.min(max, Math.max(0, scroller.scrollLeft + delta));
  if (Math.abs(next - scroller.scrollLeft) < 1) return;
  scroller.scrollTo({ left: next, behavior });
}
