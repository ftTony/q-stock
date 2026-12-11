import { describe, expect, it, vi } from "vitest";
import {
  buildCalloutFigures,
  buildNoteFigures,
  buildSignpostFigures,
  buildTradeLogFigures,
  ensureAnnotateOverlays,
  readOverlayText,
} from "@/components/charts/drawing/chart-annotate-overlays";
import { ANNOTATE_TOOLS } from "@/components/charts/drawing/chart-drawing-groups";

describe("chart-annotate-overlays", () => {
  it("registers four custom annotation overlays once", () => {
    const registerOverlay = vi.fn();
    ensureAnnotateOverlays(registerOverlay);
    ensureAnnotateOverlays(registerOverlay);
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

  it("keeps sticky note compact", () => {
    const figs = buildNoteFigures({
      coordinates: [{ x: 100, y: 100 }],
      text: "卖出",
    });
    const card = figs.find((f) => f.type === "rect");
    expect((card?.attrs as { height: number }).height).toBe(36);
    expect((card?.attrs as { width: number }).width).toBeLessThanOrEqual(100);
  });
});
