import { describe, expect, it, vi } from "vitest";
import {
  buildFibExtensionFigures,
  buildFibFanFigures,
  buildFibTimezoneFigures,
  ensureFibOverlays,
} from "@/components/charts/drawing/chart-fib-overlays";

describe("chart-fib-overlays", () => {
  it("re-registers extension / fan / timezone so figure fixes apply", () => {
    const registerOverlay = vi.fn();
    ensureFibOverlays(registerOverlay);
    ensureFibOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0]?.name);
    expect(names.filter((n) => n === "fibExtension")).toHaveLength(2);
    expect(new Set(names)).toEqual(
      new Set(["fibExtension", "fibFan", "fibTimezone"]),
    );
  });

  it("does not preview A→B while waiting for the third point", () => {
    expect(
      buildFibExtensionFigures({
        coordinates: [
          { x: 10, y: 100 },
          { x: 40, y: 20 },
        ],
        points: [{ value: 100 }, { value: 140 }],
        bounding: { width: 200 },
      }),
    ).toEqual([]);
  });

  it("buildFibExtensionFigures projects C + ratio×(B−A), levels only", () => {
    // TradingView trend-based extension: A=100, B=140, C=120 → 1.0 = 160
    const figs = buildFibExtensionFigures({
      coordinates: [
        { x: 10, y: 100 },
        { x: 40, y: 20 },
        { x: 70, y: 60 },
      ],
      points: [{ value: 100 }, { value: 140 }, { value: 120 }],
      bounding: { width: 200 },
      precision: 2,
    });
    expect(figs).toHaveLength(2);
    const lines = figs[0].attrs as Array<{ coordinates: { x: number; y: number }[] }>;
    const texts = figs[1].attrs as Array<{ text: string }>;
    // Horizontal levels only (no A→B / B→C connectors)
    expect(lines.length).toBe(8);
    expect(lines.every((l) => l.coordinates[0].y === l.coordinates[1].y)).toBe(
      true,
    );
    expect(texts.some((t) => t.text.startsWith("160.00"))).toBe(true);
    expect(texts.some((t) => t.text.includes("(100.0%)"))).toBe(true);
  });

  it("buildFibFanFigures emits one ray per ratio", () => {
    const figs = buildFibFanFigures({
      coordinates: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
      ],
      bounding: { width: 400, height: 300 },
    });
    expect(figs).toHaveLength(1);
    const lines = figs[0].attrs as unknown[];
    expect(lines).toHaveLength(6);
  });

  it("buildFibTimezoneFigures places vertical fib intervals", () => {
    const figs = buildFibTimezoneFigures({
      coordinates: [
        { x: 50, y: 10 },
        { x: 70, y: 10 },
      ],
      bounding: { width: 500, height: 200 },
    });
    const lines = figs[0].attrs as Array<{ coordinates: { x: number }[] }>;
    expect(lines[0].coordinates[0].x).toBe(50);
    expect(lines[1].coordinates[0].x).toBe(70);
    expect(lines[2].coordinates[0].x).toBe(90);
  });
});
