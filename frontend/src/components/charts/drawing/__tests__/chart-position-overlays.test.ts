import { describe, expect, it, vi } from "vitest";
import {
  buildLongPositionFigures,
  buildShortPositionFigures,
  computePositionSummary,
  ensurePositionOverlays,
} from "@/components/charts/drawing/chart-position-overlays";

describe("computePositionSummary", () => {
  it("computes R:R for a valid long", () => {
    const s = computePositionSummary(100, 90, 120, "long");
    expect(s.risk).toBe(10);
    expect(s.reward).toBe(20);
    expect(s.ratio).toBe(2);
    expect(s.ratioText).toBe("1 : 2.0");
    expect(s.validGeometry).toBe(true);
  });

  it("computes R:R for a valid short", () => {
    const s = computePositionSummary(100, 110, 80, "short");
    expect(s.risk).toBe(10);
    expect(s.reward).toBe(20);
    expect(s.ratio).toBe(2);
    expect(s.validGeometry).toBe(true);
  });

  it("marks coincident stop as invalid with no fake ratio", () => {
    const s = computePositionSummary(100, 100, 120, "long");
    expect(s.validGeometry).toBe(false);
    expect(s.ratio).toBeNull();
    expect(s.ratioText).toBe("—");
  });

  it("marks wrong-side stop for long as invalid", () => {
    const s = computePositionSummary(100, 110, 120, "long");
    expect(s.validGeometry).toBe(false);
    expect(s.ratioText).toBe("—");
  });
});

describe("buildLongPositionFigures / buildShortPositionFigures", () => {
  const coords = [
    { x: 40, y: 50 },
    { x: 40, y: 80 },
    { x: 40, y: 20 },
  ];
  const points = [{ value: 100 }, { value: 90 }, { value: 120 }];

  it("emits lines, zones, and R:R label for long", () => {
    const figs = buildLongPositionFigures({
      coordinates: coords,
      points,
      bounding: { width: 200 },
    });
    expect(figs.some((f) => f.type === "line")).toBe(true);
    expect(figs.some((f) => f.type === "polygon")).toBe(true);
    const text = figs.find((f) => f.type === "text");
    expect(text).toBeTruthy();
    expect((text?.attrs as { text: string }).text).toContain("1 : 2.0");
  });

  it("emits figures for short with valid geometry", () => {
    const figs = buildShortPositionFigures({
      coordinates: [
        { x: 40, y: 50 },
        { x: 40, y: 20 },
        { x: 40, y: 80 },
      ],
      points: [{ value: 100 }, { value: 110 }, { value: 80 }],
      bounding: { width: 200 },
    });
    expect(figs.some((f) => f.type === "polygon")).toBe(true);
    const text = figs.find((f) => f.type === "text");
    expect((text?.attrs as { text: string }).text).toContain("1 : 2.0");
  });

  it("returns empty while placing fewer than 3 points", () => {
    expect(
      buildLongPositionFigures({
        coordinates: coords.slice(0, 2),
        points: points.slice(0, 2),
        bounding: { width: 200 },
      }),
    ).toEqual([]);
  });
});

describe("ensurePositionOverlays", () => {
  it("re-registers long and short so figure fixes apply", () => {
    const registerOverlay = vi.fn();
    ensurePositionOverlays(registerOverlay);
    ensurePositionOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0].name);
    expect(names).toEqual([
      "longPosition",
      "shortPosition",
      "longPosition",
      "shortPosition",
    ]);
  });
});
