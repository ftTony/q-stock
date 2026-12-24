import { describe, expect, it, vi } from "vitest";
import { createLiveBarPaintCoalesce } from "@/components/charts/live-bar-paint-coalesce";

describe("createLiveBarPaintCoalesce", () => {
  it("coalesces multiple pushes into one apply per frame", () => {
    const apply = vi.fn();
    let rafCb: ((time: number) => void) | null = null;
    const coalesce = createLiveBarPaintCoalesce({
      apply,
      minIntervalMs: 0,
      isVisible: () => true,
      requestAnimationFrame: (cb) => {
        rafCb = cb;
        return 1;
      },
      cancelAnimationFrame: () => {},
    });

    coalesce.push({ close: 1 });
    coalesce.push({ close: 2 });
    coalesce.push({ close: 3 });
    expect(apply).not.toHaveBeenCalled();
    expect(rafCb).not.toBeNull();
    rafCb!(0);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith({ close: 3 });
  });

  it("does not flush while hidden; flushes once when visible again", () => {
    const apply = vi.fn();
    let visible = false;
    let rafCb: ((time: number) => void) | null = null;
    const coalesce = createLiveBarPaintCoalesce({
      apply,
      minIntervalMs: 0,
      isVisible: () => visible,
      requestAnimationFrame: (cb) => {
        rafCb = cb;
        return 1;
      },
      cancelAnimationFrame: () => {},
    });

    coalesce.push({ close: 10 });
    expect(apply).not.toHaveBeenCalled();
    expect(rafCb).toBeNull();

    coalesce.push({ close: 11 });
    visible = true;
    coalesce.setVisible(true);
    expect(rafCb).not.toBeNull();
    rafCb!(0);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith({ close: 11 });
  });

  it("cancel drops pending without apply", () => {
    const apply = vi.fn();
    const coalesce = createLiveBarPaintCoalesce({
      apply,
      minIntervalMs: 0,
      isVisible: () => true,
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
    });
    coalesce.push({ close: 1 });
    coalesce.cancel();
    coalesce.flush();
    expect(apply).not.toHaveBeenCalled();
  });

  it("respects minIntervalMs: burst after first apply waits then latest-wins", () => {
    const apply = vi.fn();
    let now = 1_000;
    let rafCb: ((time: number) => void) | null = null;
    let timeoutCb: (() => void) | null = null;
    const coalesce = createLiveBarPaintCoalesce({
      apply,
      minIntervalMs: 33,
      now: () => now,
      isVisible: () => true,
      requestAnimationFrame: (cb) => {
        rafCb = cb;
        return 1;
      },
      cancelAnimationFrame: () => {
        rafCb = null;
      },
      setTimeout: (cb) => {
        timeoutCb = cb;
        return 1 as unknown as ReturnType<typeof setTimeout>;
      },
      clearTimeout: () => {
        timeoutCb = null;
      },
    });

    coalesce.push({ close: 1 });
    rafCb!(0);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenLastCalledWith({ close: 1 });

    // Immediate second burst — should delay, not apply yet
    coalesce.push({ close: 2 });
    coalesce.push({ close: 3 });
    expect(rafCb).not.toBeNull();
    rafCb!(0);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(timeoutCb).not.toBeNull();

    now = 1_040;
    timeoutCb!();
    expect(apply).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenLastCalledWith({ close: 3 });
  });
});
