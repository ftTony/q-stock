import { describe, expect, it, vi } from "vitest";
import {
  buildCalloutFigures,
  buildNoteFigures,
  buildSignpostFigures,
  buildTradeLogFigures,
  ensureAnnotateOverlays,
  readOverlayText,
  refreshAnnotateOverlayFigures,
} from "@/components/charts/drawing/chart-annotate-overlays";
import { ANNOTATE_TOOLS } from "@/components/charts/drawing/chart-drawing-groups";

describe("chart-annotate-overlays", () => {
  it("re-registers annotation overlays so templates can hot-update", () => {
    const registerOverlay = vi.fn();
    ensureAnnotateOverlays(registerOverlay);
    ensureAnnotateOverlays(registerOverlay);
    expect(registerOverlay).toHaveBeenCalledTimes(10);
    expect(new Set(registerOverlay.mock.calls.map((c) => c[0]?.name))).toEqual(
      new Set([
        "simpleAnnotation",
        "callout",
        "note",
        "signpost",
        "tradeLog",
      ]),
    );
    const plain = registerOverlay.mock.calls.find(
      (c) => c[0]?.name === "simpleAnnotation",
    )?.[0];
    expect(plain?.styles?.text?.backgroundColor).toBe("transparent");
    const callout = registerOverlay.mock.calls.find(
      (c) => c[0]?.name === "callout",
    )?.[0];
    expect(callout?.totalStep).toBe(3);
    expect(typeof callout?.createPointFigures).toBe("function");
  });

  it("refreshes createPointFigures on existing annotate overlays", () => {
    const overrideOverlay = vi.fn(() => true);
    const getOverlays = vi.fn((filter?: { name?: string }) => {
      if (filter?.name === "callout") return [{ id: "c1" }];
      return [];
    });
    refreshAnnotateOverlayFigures({ getOverlays, overrideOverlay });
    expect(overrideOverlay).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "c1",
        createPointFigures: expect.any(Function),
      }),
    );
  });

  it("catalog keeps a lean six-tool annotate set", () => {
    expect(ANNOTATE_TOOLS.map((t) => t.id)).toEqual([
      "simpleAnnotation",
      "simpleTag",
      "callout",
      "note",
      "signpost",
      "tradeLog",
    ]);
  });

  it("readOverlayText normalizes extendData", () => {
    expect(readOverlayText("hello")).toBe("hello");
    expect(readOverlayText(null)).toBe("");
    expect(readOverlayText(12)).toBe("12");
  });

  it("kept tools use distinct silhouettes", () => {
    const pt = [{ x: 40, y: 60 }];
    const callout = buildCalloutFigures({
      coordinates: [
        { x: 10, y: 50 },
        { x: 80, y: 20 },
      ],
      text: "标注",
    });
    const note = buildNoteFigures({ coordinates: pt, text: "便签" });
    const sign = buildSignpostFigures({ coordinates: pt, text: "路标" });
    const trade = buildTradeLogFigures({ coordinates: pt, text: "" });

    const figType = (f: { type: string }) => f.type;
    expect(callout.some((f) => figType(f) === "line")).toBe(false);
    expect(callout.some((f) => f.type === "rect")).toBe(true);
    expect(callout.some((f) => f.type === "polygon")).toBe(true);
    expect(note.some((f) => f.type === "polygon")).toBe(true);
    expect(sign.some((f) => f.type === "circle")).toBe(true);
    expect(trade.filter((f) => f.type === "rect").length).toBeGreaterThanOrEqual(
      2,
    );
    expect(
      trade.find((f) => f.type === "text")?.attrs,
    ).toMatchObject({ text: "交易" });
  });

  it("keeps sticky note compact with a short triangle stem", () => {
    const figs = buildNoteFigures({
      coordinates: [{ x: 100, y: 100 }],
      text: "卖出",
    });
    const card = figs.find((f) => f.type === "rect");
    const stems = figs.filter((f) => f.type === "polygon");
    expect((card?.attrs as { height: number }).height).toBe(32);
    expect((card?.attrs as { width: number }).width).toBeLessThanOrEqual(140);
    expect(figs.some((f) => (f as { type: string }).type === "line")).toBe(
      false,
    );
    // Stem + dog-ear
    expect(stems.length).toBeGreaterThanOrEqual(2);
    const stem = stems[0];
    const pts = (stem?.attrs as { coordinates: Array<{ x: number; y: number }> })
      .coordinates;
    expect(pts[0]).toEqual({ x: 100, y: 100 });
    expect(Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y)).toBeLessThan(
      20,
    );
  });

  it("draws a translucent wedge with handle on the chip corner", () => {
    const figs = buildCalloutFigures({
      coordinates: [
        { x: 10, y: 80 },
        { x: 60, y: 20 },
      ],
      text: "添加文字",
      textSize: 14,
    });
    const pointer = figs.find((f) => f.type === "polygon");
    const card = figs.find((f) => f.type === "rect");
    const label = figs.find((f) => f.type === "text");
    const pts = (pointer?.attrs as { coordinates: Array<{ x: number; y: number }> })
      .coordinates;
    expect(pts).toHaveLength(3);
    expect(pts[0]).toEqual({ x: 10, y: 80 });
    // Tip is below-left → attach is the chip's top-left corner.
    expect(card?.attrs).toMatchObject({ x: 60, y: 20 });
    // Pointer base is a short segment, not the full chip edge.
    const base = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);
    const cardW = (card?.attrs as { width: number }).width;
    expect(base).toBeLessThan(cardW * 0.5);
    expect(base).toBeLessThanOrEqual(14.01);
    expect(label?.styles).toMatchObject({ size: 14 });
    expect(String((pointer?.styles as { color?: string })?.color)).toMatch(
      /^rgba\(/,
    );
    expect(String((card?.styles as { color?: string })?.color)).toMatch(
      /^rgba\(/,
    );
  });

  it("scales note text and card with textSize", () => {
    const small = buildNoteFigures({
      coordinates: [{ x: 100, y: 100 }],
      text: "时间",
      textSize: 10,
    });
    const large = buildNoteFigures({
      coordinates: [{ x: 100, y: 100 }],
      text: "时间",
      textSize: 18,
    });
    const smallText = small.find((f) => f.type === "text");
    const largeText = large.find((f) => f.type === "text");
    expect(smallText?.styles).toMatchObject({ size: 10 });
    expect(largeText?.styles).toMatchObject({ size: 18 });
    const smallH = (small.find((f) => f.type === "rect")?.attrs as { height: number })
      .height;
    const largeH = (large.find((f) => f.type === "rect")?.attrs as { height: number })
      .height;
    expect(largeH).toBeGreaterThan(smallH);
  });
});

