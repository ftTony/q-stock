/**
 * Latest-wins coalesce for klinecharts subscribeBar applies.
 * Visible: rAF + optional minInterval (≈15fps). Hidden: keep pending, flush once on show.
 */

export const LIVE_BAR_PAINT_MIN_INTERVAL_MS = 66;

export type LiveBarPaintCoalesce = {
  /** Queue a bar; schedules at most one paint while visible (respects minInterval). */
  push: (bar: unknown) => void;
  /** Cancel pending schedule and drop pending bar. */
  cancel: () => void;
  /** Flush pending immediately if any (tests / forced sync). */
  flush: () => void;
  /** Gate paints; becoming visible flushes any pending bar once. */
  setVisible: (visible: boolean) => void;
};

export type LiveBarPaintCoalesceOptions = {
  apply: (bar: unknown) => void;
  /**
   * Minimum ms between applies while visible. `0` = rAF-only (no floor).
   * Default {@link LIVE_BAR_PAINT_MIN_INTERVAL_MS}.
   */
  minIntervalMs?: number;
  /** Defaults to document visibility; inject for tests. */
  isVisible?: () => boolean;
  /** Inject for tests (defaults to Date.now). */
  now?: () => number;
  requestAnimationFrame?: (cb: FrameRequestCallback) => number;
  cancelAnimationFrame?: (id: number) => void;
  setTimeout?: (cb: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout?: (id: ReturnType<typeof setTimeout>) => void;
};

export function createLiveBarPaintCoalesce(
  opts: LiveBarPaintCoalesceOptions,
): LiveBarPaintCoalesce {
  const minIntervalMs =
    opts.minIntervalMs === undefined
      ? LIVE_BAR_PAINT_MIN_INTERVAL_MS
      : Math.max(0, opts.minIntervalMs);
  const nowFn = opts.now ?? (() => Date.now());
  const raf =
    opts.requestAnimationFrame ??
    (typeof requestAnimationFrame !== "undefined"
      ? requestAnimationFrame.bind(globalThis)
      : null);
  const caf =
    opts.cancelAnimationFrame ??
    (typeof cancelAnimationFrame !== "undefined"
      ? cancelAnimationFrame.bind(globalThis)
      : null);
  const st =
    opts.setTimeout ??
    (typeof setTimeout !== "undefined" ? setTimeout.bind(globalThis) : null);
  const ct =
    opts.clearTimeout ??
    (typeof clearTimeout !== "undefined" ? clearTimeout.bind(globalThis) : null);
  const isVisible =
    opts.isVisible ??
    (() =>
      typeof document === "undefined"
        ? true
        : document.visibilityState === "visible");

  let pending: unknown | undefined;
  let hasPending = false;
  let rafId: number | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastFlushAt = 0;
  let visible = isVisible();

  function clearRaf() {
    if (rafId != null && caf) {
      caf(rafId);
    }
    rafId = null;
  }

  function clearDelay() {
    if (timeoutId != null && ct) {
      ct(timeoutId);
    }
    timeoutId = null;
  }

  function clearSchedule() {
    clearRaf();
    clearDelay();
  }

  /** Apply pending immediately (no interval gate). */
  function flushNow() {
    clearSchedule();
    if (!hasPending) return;
    const bar = pending;
    pending = undefined;
    hasPending = false;
    lastFlushAt = nowFn();
    opts.apply(bar);
  }

  /**
   * Flush when interval allows; otherwise delay until minInterval elapses.
   * Still latest-wins on the held pending bar.
   */
  function flushWhenReady() {
    clearSchedule();
    if (!hasPending || !visible) return;
    const elapsed = nowFn() - lastFlushAt;
    if (minIntervalMs > 0 && lastFlushAt > 0 && elapsed < minIntervalMs) {
      const wait = minIntervalMs - elapsed;
      if (!st) {
        flushNow();
        return;
      }
      timeoutId = st(() => {
        timeoutId = null;
        if (!visible) return;
        flushWhenReady();
      }, wait);
      return;
    }
    flushNow();
  }

  function schedule() {
    if (!visible || rafId != null || timeoutId != null) return;
    if (!raf) {
      flushWhenReady();
      return;
    }
    rafId = raf(() => {
      rafId = null;
      if (!visible) return;
      flushWhenReady();
    });
  }

  return {
    push(bar) {
      pending = bar;
      hasPending = true;
      if (visible) schedule();
    },
    cancel() {
      clearSchedule();
      pending = undefined;
      hasPending = false;
    },
    flush: flushNow,
    setVisible(next) {
      visible = next;
      if (visible && hasPending) schedule();
      else if (!visible) clearSchedule();
    },
  };
}
