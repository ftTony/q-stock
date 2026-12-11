/**
 * Latest-wins rAF coalesce for klinecharts subscribeBar applies.
 * Hidden documents keep the pending bar and flush once when visible again.
 */

export type LiveBarPaintCoalesce = {
  /** Queue a bar; schedules at most one rAF while visible. */
  push: (bar: unknown) => void;
  /** Cancel pending rAF and drop pending bar. */
  cancel: () => void;
  /** Flush pending immediately if any (tests / forced sync). */
  flush: () => void;
  /** Gate paints; becoming visible flushes any pending bar once. */
  setVisible: (visible: boolean) => void;
};

export type LiveBarPaintCoalesceOptions = {
  apply: (bar: unknown) => void;
  /** Defaults to document visibility; inject for tests. */
  isVisible?: () => boolean;
  requestAnimationFrame?: (cb: FrameRequestCallback) => number;
  cancelAnimationFrame?: (id: number) => void;
};

export function createLiveBarPaintCoalesce(
  opts: LiveBarPaintCoalesceOptions,
): LiveBarPaintCoalesce {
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
  const isVisible =
    opts.isVisible ??
    (() =>
      typeof document === "undefined"
        ? true
        : document.visibilityState === "visible");

  let pending: unknown | undefined;
  let hasPending = false;
  let rafId: number | null = null;
  let visible = isVisible();

  function clearRaf() {
    if (rafId != null && caf) {
      caf(rafId);
    }
    rafId = null;
  }

  function flush() {
    clearRaf();
    if (!hasPending) return;
    const bar = pending;
    pending = undefined;
    hasPending = false;
    opts.apply(bar);
  }

  function schedule() {
    if (!visible || rafId != null) return;
    if (!raf) {
      flush();
      return;
    }
    rafId = raf(() => {
      rafId = null;
      if (!visible) return;
      flush();
    });
  }

  return {
    push(bar) {
      pending = bar;
      hasPending = true;
      if (visible) schedule();
    },
    cancel() {
      clearRaf();
      pending = undefined;
      hasPending = false;
    },
    flush,
    setVisible(next) {
      visible = next;
      if (visible && hasPending) schedule();
      else if (!visible) clearRaf();
    },
  };
}
