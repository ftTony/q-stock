import { describe, expect, it } from "vitest";
import {
  appendBoxHitPads,
  appendDrawingHitPads,
  wrapCreatePointFiguresWithHitPads,
  type HitFigure,
} from "@/components/charts/drawing/chart-drawing-hit-targets";

describe("chart-drawing-hit-targets", () => {
  it("appendDrawingHitPads samples the polyline only (not the AABB box)", () => {
    const figs = appendDrawingHitPads([] as HitFigure[], [
      { x: 10, y: 20 },
      { x: 90, y: 60 },
    ]);
    const circles = figs.filter((f) => f.type === "circle") as Array<{
      attrs: { x: number; y: number };
    }>;
    // All pads should lie near the diagonal A→B, not on the far box corners.
    const onDiagonal = circles.every((f) => {
      const { x, y } = f.attrs;
      // Line y = 20 + (40/80)*(x-10) = 0.5x + 15; allow pad radius slack
      const expectedY = 0.5 * x + 15;
      return Math.abs(y - expectedY) < 1;
    });
    expect(onDiagonal).toBe(true);
    // Must not place a pad at the empty corner (90, 20)
    expect(
      circles.some(
        (f) => Math.abs(f.attrs.x - 90) < 1 && Math.abs(f.attrs.y - 20) < 1,
      ),
    ).toBe(false);
  });

  it("appendBoxHitPads samples all four box edges", () => {
    const figs = appendBoxHitPads([] as HitFigure[], [
      { x: 10, y: 20 },
      { x: 90, y: 60 },
    ]);
    const circles = figs.filter((f) => f.type === "circle") as Array<{
      attrs: { x: number; y: number };
    }>;
    expect(circles.length).toBeGreaterThan(8);
    expect(
      circles.some(
        (f) => Math.abs(f.attrs.x - 90) < 1 && Math.abs(f.attrs.y - 20) < 1,
      ),
    ).toBe(true);
  });

  it("wrapCreatePointFiguresWithHitPads keeps base figures", () => {
    const wrapped = wrapCreatePointFiguresWithHitPads(() => [
      { type: "line", attrs: { coordinates: [] } },
    ]);
    const figs = wrapped({
      coordinates: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
      ],
    });
    expect(figs.some((f) => f.type === "line")).toBe(true);
    expect(figs.filter((f) => f.type === "circle").length).toBeGreaterThan(2);
  });
});
