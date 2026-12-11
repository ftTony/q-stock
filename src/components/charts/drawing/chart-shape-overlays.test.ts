import { describe, expect, it, vi } from "vitest";
import {
  buildArrowFigures,
  buildArrowMarkerFigures,
  buildEllipseFigures,
  buildHighlighterFigures,
  buildPolylineFigures,
  buildRectFigures,
  buildTriangleFigures,
  ensureShapeOverlays,
} from "@/components/charts/drawing/chart-shape-overlays";

describe("chart-shape-overlays", () => {
  it("registers brush/shape overlays once", () => {
    const registerOverlay = vi.fn();
    ensureShapeOverlays(registerOverlay);
    ensureShapeOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0]?.name);
    expect(new Set(names)).toEqual(
      new Set([
        "rect",
        "arrow",
        "highlighter",
        "arrowUp",
        "arrowDown",
        "ellipse",
        "triangle",
        "polyline",
      ]),
    );
  });

  it("buildRectFigures builds stroke rect from two points", () => {
    expect(
      buildRectFigures([
        { x: 10, y: 40 },
        { x: 30, y: 20 },
      ]),
    ).toEqual([
      {
        type: "rect",
        attrs: { x: 10, y: 20, width: 20, height: 20 },
        styles: { style: "stroke" },
      },
    ]);
  });

  it("buildArrowFigures returns line + head polygon", () => {
    const figs = buildArrowFigures([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]);
    expect(figs).toHaveLength(2);
    expect(figs[0].type).toBe("line");
    expect(figs[1].type).toBe("polygon");
    expect(figs[1].attrs.coordinates).toHaveLength(3);
  });

  it("buildHighlighterFigures draws continuous path", () => {
    const figs = buildHighlighterFigures([
      { x: 0, y: 0 },
      { x: 5, y: 5 },
      { x: 10, y: 2 },
    ]);
    expect(figs).toHaveLength(1);
    expect(figs[0].styles?.size).toBe(14);
  });

  it("buildArrowMarkerFigures places tip at click", () => {
    const up = buildArrowMarkerFigures([{ x: 50, y: 80 }], -1);
    expect(up[1].attrs.coordinates[0]).toEqual({ x: 50, y: 80 });
    const down = buildArrowMarkerFigures([{ x: 50, y: 80 }], 1);
    expect(down[0].attrs.coordinates[1].y).toBeLessThan(80);
  });

  it("buildEllipseFigures approximates ellipse polygon", () => {
    const figs = buildEllipseFigures(
      [
        { x: 0, y: 0 },
        { x: 100, y: 50 },
      ],
      24,
    );
    expect(figs[0].type).toBe("polygon");
    expect(figs[0].attrs.coordinates).toHaveLength(24);
  });

  it("buildTriangleFigures needs three corners", () => {
    expect(buildTriangleFigures([{ x: 0, y: 0 }])).toEqual([]);
    const closed = buildTriangleFigures([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 8 },
    ]);
    expect(closed[0].type).toBe("polygon");
  });

  it("buildPolylineFigures needs at least two points", () => {
    expect(buildPolylineFigures([{ x: 0, y: 0 }])).toEqual([]);
    expect(
      buildPolylineFigures([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 0 },
      ])[0].attrs.coordinates,
    ).toHaveLength(3);
  });
});
