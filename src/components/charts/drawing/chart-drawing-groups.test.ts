import { describe, expect, it } from "vitest";
import {
  ANNOTATE_TOOLS,
  BRUSH_SHAPE_TOOLS,
  DRAWING_STRIP_GROUPS,
  FIB_TOOLS,
  isLiveDrawingTool,
  trendLineToolIds,
} from "@/components/charts/drawing/chart-drawing-groups";

const REQUIRED_TREND_IDS = [
  "segment",
  "rayLine",
  "straightLine",
  "horizontalStraightLine",
  "verticalStraightLine",
  "parallelStraightLine",
  "priceLine",
] as const;

describe("chart-drawing-groups", () => {
  it("trend line group has unique ids and required core tools", () => {
    const ids = trendLineToolIds();
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of REQUIRED_TREND_IDS) {
      expect(ids).toContain(id);
    }
  });

  it("includes horizontal/vertical ray and segment variants", () => {
    const ids = trendLineToolIds();
    expect(ids).toContain("horizontalRayLine");
    expect(ids).toContain("horizontalSegment");
    expect(ids).toContain("verticalRayLine");
    expect(ids).toContain("verticalSegment");
  });

  it("exposes brush / fib / annotate / measure groups", () => {
    expect(DRAWING_STRIP_GROUPS.map((g) => g.id)).toEqual([
      "trend",
      "fib",
      "brush",
      "annotate",
      "measure",
    ]);
    expect(FIB_TOOLS.every((t) => !t.comingSoon)).toBe(true);
    expect(BRUSH_SHAPE_TOOLS.every((t) => !t.comingSoon)).toBe(true);
    expect(ANNOTATE_TOOLS.every((t) => !t.comingSoon)).toBe(true);
  });

  it("marks only wired overlays as live", () => {
    expect(isLiveDrawingTool("brush")).toBe(true);
    expect(isLiveDrawingTool("simpleTag")).toBe(true);
    expect(isLiveDrawingTool("rect")).toBe(true);
    expect(isLiveDrawingTool("arrow")).toBe(true);
    expect(isLiveDrawingTool("highlighter")).toBe(true);
    expect(isLiveDrawingTool("ellipse")).toBe(true);
    expect(isLiveDrawingTool("polyline")).toBe(true);
    expect(isLiveDrawingTool("fibExtension")).toBe(true);
    expect(isLiveDrawingTool("fibFan")).toBe(true);
    expect(isLiveDrawingTool("fibTimezone")).toBe(true);
    expect(isLiveDrawingTool("callout")).toBe(true);
    expect(isLiveDrawingTool("tradeLog")).toBe(true);
    expect(isLiveDrawingTool("datePriceRange")).toBe(true);
    expect(isLiveDrawingTool("anchoredVwap")).toBe(true);
    expect(isLiveDrawingTool("comment")).toBe(false);
    expect(isLiveDrawingTool("priceNote")).toBe(false);
    expect(isLiveDrawingTool("ideaNote")).toBe(false);
  });

  it("every catalog entry has label and icon keys", () => {
    for (const group of DRAWING_STRIP_GROUPS) {
      expect(group.labelKey.length).toBeGreaterThan(0);
      for (const tool of group.tools) {
        expect(tool.id.length).toBeGreaterThan(0);
        expect(tool.labelKey.length).toBeGreaterThan(0);
        expect(tool.icon.length).toBeGreaterThan(0);
      }
    }
  });
});
