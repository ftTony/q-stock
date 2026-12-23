import { describe, expect, it, vi } from "vitest";
import {
  buildFibExtensionFigures,
  buildFibFanFigures,
  buildFibTimezoneFigures,
  buildFibonacciLineFigures,
  ensureFibOverlays,
  RETRACE_LEVELS,
} from "@/components/charts/drawing/chart-fib-overlays";

describe("chart-fib-overlays", () => {
  it("re-registers retracement / extension / fan / timezone so figure fixes apply", () => {
    const registerOverlay = vi.fn();
    ensureFibOverlays(registerOverlay);
    ensureFibOverlays(registerOverlay);
    const names = registerOverlay.mock.calls.map((c) => c[0]?.name);
    expect(names.filter((n) => n === "fibonacciLine")).toHaveLength(2);
    expect(new Set(names)).toEqual(
      new Set(["fibonacciLine", "fibExtension", "fibFan", "fibTimezone"]),
    );
  });

  it("buildFibonacciLineFigures emits soft bands between consecutive levels", () => {
    const figs = buildFibonacciLineFigures({
      coordinates: [
        { x: 10, y: 0 },
        { x: 40, y: 100 },
      ],
      points: [{ value: 200 }, { value: 100 }],
      bounding: { width: 300 },
      precision: 2,
      bandAlpha: 0.14,
    });
    const bands = figs.filter((f) => f.type === "polygon");
    const lines = figs.filter((f) => f.type === "line");
    const texts = figs.filter((f) => f.type === "text");
    expect(bands).toHaveLength(RETRACE_LEVELS.length - 1);
    expect(lines).toHaveLength(RETRACE_LEVELS.length);
    expect(texts).toHaveLength(RETRACE_LEVELS.length);
    const fill = (bands[0]!.styles as { color: string }).color;
    expect(fill.startsWith("rgba(")).toBe(true);
    expect(fill.endsWith(",0.14)")).toBe(true);
    // Labels must not inherit stroke-colored chips (unreadable).
    for (const t of texts) {
      const s = t.styles as { backgroundColor: string; color: string };
      expect(s.backgroundColor).toBe("transparent");
      expect(s.color.length).toBeGreaterThan(0);
    }
    // 100% level: value1 + (value0-value1)*1 = 200
    const textsAttrs = texts.map((t) => (t.attrs as { text: string }).text);
    expect(textsAttrs.some((t) => t.startsWith("200.00"))).toBe(true);
    expect(textsAttrs.some((t) => t.includes("(61.8%)"))).toBe(true);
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

  it("buildFibExtensionFigures projects C + ratio×(B−A) with soft bands", () => {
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
    const bands = figs.filter((f) => f.type === "polygon");
    const lines = figs.filter((f) => f.type === "line");
    const texts = figs.filter((f) => f.type === "text");
    expect(bands.length).toBe(7);
    expect(lines.length).toBe(8);
    expect(lines.every((l) => {
      const c = (l.attrs as { coordinates: { y: number }[] }).coordinates;
      return c[0]!.y === c[1]!.y;
    })).toBe(true);
    const textsAttrs = texts.map((t) => (t.attrs as { text: string }).text);
    expect(textsAttrs.some((t) => t.startsWith("160.00"))).toBe(true);
    expect(textsAttrs.some((t) => t.includes("(100.0%)"))).toBe(true);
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
    const lines = figs[0]!.attrs as unknown[];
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
    const lines = figs[0]!.attrs as Array<{ coordinates: { x: number }[] }>;
    expect(lines[0]!.coordinates[0]!.x).toBe(50);
    expect(lines[1]!.coordinates[0]!.x).toBe(70);
    expect(lines[2]!.coordinates[0]!.x).toBe(90);
  });
});
