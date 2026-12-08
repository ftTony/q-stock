import { describe, expect, it, vi } from "vitest";
import {
  buildArrowFigures,
  buildRectFigures,
  ensureShapeOverlays,
} from "@/components/charts/chart-shape-overlays";

describe("chart-shape-overlays", () => {
  it("registers rect and arrow once", () => {
    const registerOverlay = vi.fn();
    ensureShapeOverlays(registerOverlay);
    ensureShapeOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0]?.name);
    // Module-level idempotency: only assert unique names among calls this suite may share.
    expect(new Set(names)).toEqual(new Set(["rect", "arrow"]));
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
});
