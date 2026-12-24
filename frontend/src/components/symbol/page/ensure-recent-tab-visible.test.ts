import { describe, expect, it, vi } from "vitest";
import { ensureRecentTabVisible } from "@/components/symbol/page/ensure-recent-tab-visible";

type FakeEl = HTMLElement & {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
  scrollTo: ReturnType<typeof vi.fn>;
};

function fakeEl(rect: Partial<DOMRect>, metrics?: Partial<FakeEl>): FakeEl {
  const el = {
    scrollLeft: 0,
    scrollWidth: 800,
    clientWidth: 200,
    scrollTo: vi.fn(),
    getBoundingClientRect: () =>
      ({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        toJSON: () => ({}),
        ...rect,
      }) as DOMRect,
    ...metrics,
  };
  return el as unknown as FakeEl;
}

describe("ensureRecentTabVisible", () => {
  it("scrolls left when the active tab is clipped on the left", () => {
    const scroller = fakeEl(
      { left: 100, right: 300, width: 200 },
      { scrollLeft: 100, scrollWidth: 800, clientWidth: 200 },
    );
    const tab = fakeEl({ left: 60, right: 140, width: 80 });

    ensureRecentTabVisible(scroller, tab, { behavior: "auto", paddingPx: 8 });

    expect(scroller.scrollTo).toHaveBeenCalledWith({
      left: 52,
      behavior: "auto",
    });
  });

  it("scrolls right when the active tab is clipped on the right", () => {
    const scroller = fakeEl(
      { left: 0, right: 200, width: 200 },
      { scrollLeft: 0, scrollWidth: 800, clientWidth: 200 },
    );
    const tab = fakeEl({ left: 160, right: 240, width: 80 });

    ensureRecentTabVisible(scroller, tab, { behavior: "auto", paddingPx: 8 });

    expect(scroller.scrollTo).toHaveBeenCalledWith({
      left: 48,
      behavior: "auto",
    });
  });

  it("does nothing when the tab is already fully visible", () => {
    const scroller = fakeEl(
      { left: 0, right: 200, width: 200 },
      { scrollLeft: 0, scrollWidth: 400, clientWidth: 200 },
    );
    const tab = fakeEl({ left: 40, right: 120, width: 80 });

    ensureRecentTabVisible(scroller, tab, { behavior: "auto" });
    expect(scroller.scrollTo).not.toHaveBeenCalled();
  });
});
