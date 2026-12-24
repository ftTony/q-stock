import { describe, expect, it, vi } from "vitest";
import {
  buildArcFigures,
  buildArrowFigures,
  buildArrowMarkFigures,
  buildArrowMarkerFigures,
  buildCircleFigures,
  buildCurveFigures,
  buildDoubleCurveFigures,
  buildEllipseFigures,
  buildHighlighterFigures,
  buildPathFigures,
  buildPolylineFigures,
  buildRectFigures,
  buildRotatedRectFigures,
  buildTriangleFigures,
  ensureShapeOverlays,
} from "@/components/charts/drawing/chart-shape-overlays";

const EXPECTED_NAMES = [
  "rect",
  "rotatedRect",
  "arrow",
  "arrowMarker",
  "highlighter",
  "arrowUp",
  "arrowDown",
  "ellipse",
  "circle",
  "triangle",
  "polyline",
  "path",
  "arc",
  "curve",
  "doubleCurve",
];

describe("chart-shape-overlays", () => {
  it("re-registers shape overlays so figure fixes apply", () => {
    const registerOverlay = vi.fn();
    ensureShapeOverlays(registerOverlay);
    ensureShapeOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0]?.name);
    expect(names.filter((n) => n === "rotatedRect")).toHaveLength(2);
    expect(new Set(names)).toEqual(new Set(EXPECTED_NAMES));
  });

  it("buildRectFigures stroke-only without fill opts (measure)", () => {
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

  it("buildRectFigures soft-fills when color opts given", () => {
    const figs = buildRectFigures(
      [
        { x: 10, y: 40 },
        { x: 30, y: 20 },
      ],
      { color: "#2962FF", fillAlpha: 0.16 },
    );
    expect((figs[0]!.styles as { style: string }).style).toBe("stroke_fill");
    expect((figs[0]!.styles as { color: string }).color).toBe(
      "rgba(41,98,255,0.16)",
    );
  });

  it("buildArrowFigures returns line + head polygon", () => {
    const figs = buildArrowFigures([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]);
    expect(figs).toHaveLength(2);
    expect(figs[0]!.type).toBe("line");
    expect(figs[1]!.type).toBe("polygon");
    expect(
      (figs[1]!.attrs as { coordinates: unknown[] }).coordinates,
    ).toHaveLength(3);
  });

  it("buildHighlighterFigures draws continuous path", () => {
    const figs = buildHighlighterFigures([
      { x: 0, y: 0 },
      { x: 5, y: 5 },
      { x: 10, y: 2 },
    ]);
    expect(figs).toHaveLength(1);
    expect(figs[0]!.styles?.size).toBe(14);
  });

  it("buildArrowMarkerFigures places tip at click", () => {
    const up = buildArrowMarkerFigures([{ x: 50, y: 80 }], -1);
    expect(
      (up[1]!.attrs as { coordinates: { x: number; y: number }[] })
        .coordinates[0],
    ).toEqual({ x: 50, y: 80 });
    const down = buildArrowMarkerFigures([{ x: 50, y: 80 }], 1);
    expect(
      (down[0]!.attrs as { coordinates: { y: number }[] }).coordinates[1]!.y,
    ).toBeLessThan(80);
  });

  it("buildArrowMarkFigures matches bold wedge: point tail, thick neck, big head", () => {
    const short = buildArrowMarkFigures([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
    ]);
    const long = buildArrowMarkFigures([
      { x: 0, y: 0 },
      { x: 160, y: 0 },
    ]);
    const s = (short[0]!.attrs as { coordinates: { x: number; y: number }[] })
      .coordinates;
    const l = (long[0]!.attrs as { coordinates: { x: number; y: number }[] })
      .coordinates;
    expect(s[3]).toEqual({ x: 40, y: 0 });
    expect(l[3]).toEqual({ x: 160, y: 0 });
    // Near-point start → thick neck → wider head
    expect(Math.abs(s[0]!.y)).toBeLessThan(2);
    expect(Math.abs(s[1]!.y)).toBeGreaterThan(Math.abs(s[0]!.y) * 5);
    expect(Math.abs(s[2]!.y)).toBeGreaterThan(Math.abs(s[1]!.y));
    // Scales with length
    expect(Math.abs(l[1]!.y)).toBeGreaterThan(Math.abs(s[1]!.y));
    expect(Math.abs(l[2]!.y)).toBeGreaterThan(Math.abs(s[2]!.y));
    // Neck ≈ 12% of length on the long mark
    expect(Math.abs(l[1]!.y)).toBeGreaterThan(160 * 0.1);
  });

  it("buildEllipseFigures approximates ellipse with soft fill", () => {
    const figs = buildEllipseFigures(
      [
        { x: 0, y: 0 },
        { x: 100, y: 50 },
      ],
      { segments: 24, color: "#2962FF", fillAlpha: 0.16 },
    );
    expect(figs[0]!.type).toBe("polygon");
    expect(
      (figs[0]!.attrs as { coordinates: unknown[] }).coordinates,
    ).toHaveLength(24);
    const s = figs[0]!.styles as {
      style: string;
      color: string;
      borderColor: string;
    };
    expect(s.style).toBe("stroke_fill");
    expect(s.color).toBe("rgba(41,98,255,0.16)");
    expect(s.borderColor).toBe("#2962FF");
  });

  it("buildCircleFigures uses equal radius from center with fill", () => {
    const figs = buildCircleFigures(
      [
        { x: 50, y: 50 },
        { x: 80, y: 50 },
      ],
      { segments: 24, color: "#089981" },
    );
    const pts = (figs[0]!.attrs as { coordinates: { x: number; y: number }[] })
      .coordinates;
    const r = 30;
    for (const p of pts) {
      expect(Math.hypot(p.x - 50, p.y - 50)).toBeCloseTo(r, 5);
    }
    expect((figs[0]!.styles as { style: string }).style).toBe("stroke_fill");
  });

  it("buildRotatedRectFigures tilts with base edge and soft fill", () => {
    const preview = buildRotatedRectFigures([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
    ]);
    expect(preview[0]!.type).toBe("line");
    const figs = buildRotatedRectFigures(
      [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 10, y: 20 },
      ],
      { color: "#2962FF", fillAlpha: 0.16 },
    );
    const corners = (
      figs[0]!.attrs as { coordinates: { x: number; y: number }[] }
    ).coordinates;
    expect(corners).toHaveLength(4);
    expect(corners[2]!.y).toBeCloseTo(20, 5);
    expect(corners[3]!.y).toBeCloseTo(20, 5);
    expect((figs[0]!.styles as { style: string }).style).toBe("stroke_fill");
  });

  it("buildPathFigures adds terminal arrowhead", () => {
    const figs = buildPathFigures([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 40, y: 10 },
    ]);
    expect(figs.some((f) => f.type === "line")).toBe(true);
    expect(figs.some((f) => f.type === "polygon")).toBe(true);
  });

  it("buildTriangleFigures needs three corners with soft fill", () => {
    expect(buildTriangleFigures([{ x: 0, y: 0 }])).toEqual([]);
    const closed = buildTriangleFigures(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 5, y: 8 },
      ],
      { color: "#F23645", fillAlpha: 0.16 },
    );
    expect(closed[0]!.type).toBe("polygon");
    expect((closed[0]!.styles as { style: string }).style).toBe("stroke_fill");
    expect((closed[0]!.styles as { color: string }).color).toBe(
      "rgba(242,54,69,0.16)",
    );
  });

  it("buildPolylineFigures needs at least two points", () => {
    expect(buildPolylineFigures([{ x: 0, y: 0 }])).toEqual([]);
    expect(
      (
        buildPolylineFigures([
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 2, y: 0 },
        ])[0]!.attrs as { coordinates: unknown[] }
      ).coordinates,
    ).toHaveLength(3);
  });

  it("buildArcFigures emits soft fill + arc through three points", () => {
    expect(
      buildArcFigures([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ])[0]!.type,
    ).toBe("line");
    const figs = buildArcFigures(
      [
        { x: 0, y: 0 },
        { x: 50, y: 50 },
        { x: 100, y: 0 },
      ],
      { color: "#2962FF", fillAlpha: 0.16 },
    );
    expect(figs[0]!.type).toBe("polygon");
    expect((figs[0]!.styles as { color: string }).color).toBe(
      "rgba(41,98,255,0.16)",
    );
    expect(
      (figs[0]!.attrs as { coordinates: unknown[] }).coordinates.length,
    ).toBeGreaterThan(8);
    expect(figs[1]!.type).toBe("arc");
    const a = figs[1]!.attrs as { r: number; x: number; y: number };
    expect(a.r).toBeGreaterThan(0);
  });

  it("buildCurveFigures samples quadratic bezier", () => {
    const figs = buildCurveFigures([
      { x: 0, y: 0 },
      { x: 50, y: 80 },
      { x: 100, y: 0 },
    ]);
    expect(figs[0]!.type).toBe("line");
    expect(
      (figs[0]!.attrs as { coordinates: unknown[] }).coordinates.length,
    ).toBeGreaterThan(3);
  });

  it("buildDoubleCurveFigures samples cubic bezier", () => {
    expect(
      buildDoubleCurveFigures([
        { x: 0, y: 0 },
        { x: 30, y: 40 },
      ]).length,
    ).toBeGreaterThan(0);
    const figs = buildDoubleCurveFigures([
      { x: 0, y: 0 },
      { x: 30, y: 60 },
      { x: 70, y: -20 },
      { x: 100, y: 0 },
    ]);
    expect(
      (figs[0]!.attrs as { coordinates: unknown[] }).coordinates.length,
    ).toBeGreaterThan(4);
  });
});
