import { describe, expect, it } from "vitest";
import {
  ANNOTATE_TOOLS,
  ARROW_TOOLS,
  BRUSH_TOOLS,
  DRAWING_STRIP_GROUPS,
  FIB_TOOLS,
  MEASURE_TOOLS,
  SHAPE_FAMILY_SECTIONS,
  SHAPE_TOOLS,
  isLiveDrawingTool,
  shapeFamilySectionForTool,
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

  it("exposes one shapes strip entry with brush/arrow/geometry sections", () => {
    expect(DRAWING_STRIP_GROUPS.map((g) => g.id)).toEqual([
      "trend",
      "fib",
      "shapes",
      "annotate",
      "measure",
    ]);
    expect(SHAPE_FAMILY_SECTIONS.map((s) => s.id)).toEqual([
      "brush",
      "arrow",
      "shape",
    ]);
    const shapes = DRAWING_STRIP_GROUPS.find((g) => g.id === "shapes")!;
    expect(shapes.tools.map((t) => t.id)).toEqual([
      ...BRUSH_TOOLS.map((t) => t.id),
      ...ARROW_TOOLS.map((t) => t.id),
      ...SHAPE_TOOLS.map((t) => t.id),
    ]);
    expect(shapeFamilySectionForTool("highlighter")?.id).toBe("brush");
    expect(shapeFamilySectionForTool("arrowMarker")?.id).toBe("arrow");
    expect(shapeFamilySectionForTool("circle")?.id).toBe("shape");
    expect(FIB_TOOLS.every((t) => !t.comingSoon)).toBe(true);
    expect(ANNOTATE_TOOLS.every((t) => !t.comingSoon)).toBe(true);
    expect(MEASURE_TOOLS.every((t) => !t.comingSoon)).toBe(true);
    expect(MEASURE_TOOLS.map((t) => t.id)).toEqual(
      expect.arrayContaining([
        "measureRuler",
        "longPosition",
        "shortPosition",
      ]),
    );
  });

  it("marks only wired overlays as live", () => {
    expect(isLiveDrawingTool("brush")).toBe(true);
    expect(isLiveDrawingTool("arrowMarker")).toBe(true);
    expect(isLiveDrawingTool("rotatedRect")).toBe(true);
    expect(isLiveDrawingTool("comment")).toBe(false);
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
