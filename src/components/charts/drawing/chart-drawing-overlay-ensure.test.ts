import { describe, expect, it, vi } from "vitest";
import { ensureOverlaysForDrawingTool } from "@/components/charts/drawing/chart-drawing-overlay-ensure";

vi.mock("@/components/charts/drawing/chart-shape-overlays", () => ({
  ensureShapeOverlays: vi.fn(),
}));
vi.mock("@/components/charts/drawing/chart-fib-overlays", () => ({
  ensureFibOverlays: vi.fn(),
}));
vi.mock("@/components/charts/drawing/chart-annotate-overlays", () => ({
  ensureAnnotateOverlays: vi.fn(),
}));
vi.mock("@/components/charts/drawing/chart-measure-overlays", () => ({
  ensureMeasureOverlays: vi.fn(),
}));
vi.mock("@/components/charts/drawing/chart-position-overlays", () => ({
  ensurePositionOverlays: vi.fn(),
}));

describe("ensureOverlaysForDrawingTool", () => {
  it("skips packs for built-in trend tools", async () => {
    const shape = await import("@/components/charts/drawing/chart-shape-overlays");
    const fib = await import("@/components/charts/drawing/chart-fib-overlays");
    const annotate = await import("@/components/charts/drawing/chart-annotate-overlays");
    const measure = await import("@/components/charts/drawing/chart-measure-overlays");
    const position = await import(
      "@/components/charts/drawing/chart-position-overlays"
    );
    await ensureOverlaysForDrawingTool("segment", vi.fn());
    expect(shape.ensureShapeOverlays).not.toHaveBeenCalled();
    expect(fib.ensureFibOverlays).not.toHaveBeenCalled();
    expect(annotate.ensureAnnotateOverlays).not.toHaveBeenCalled();
    expect(measure.ensureMeasureOverlays).not.toHaveBeenCalled();
    expect(position.ensurePositionOverlays).not.toHaveBeenCalled();
  });

  it("loads fib pack for fibonacciLine and fibExtension", async () => {
    const shape = await import("@/components/charts/drawing/chart-shape-overlays");
    const fib = await import("@/components/charts/drawing/chart-fib-overlays");
    const annotate = await import("@/components/charts/drawing/chart-annotate-overlays");
    vi.mocked(shape.ensureShapeOverlays).mockClear();
    vi.mocked(fib.ensureFibOverlays).mockClear();
    vi.mocked(annotate.ensureAnnotateOverlays).mockClear();

    await ensureOverlaysForDrawingTool("fibonacciLine", vi.fn());
    expect(fib.ensureFibOverlays).toHaveBeenCalledOnce();
    expect(shape.ensureShapeOverlays).not.toHaveBeenCalled();

    vi.mocked(fib.ensureFibOverlays).mockClear();
    await ensureOverlaysForDrawingTool("fibExtension", vi.fn());
    expect(fib.ensureFibOverlays).toHaveBeenCalledOnce();
    expect(annotate.ensureAnnotateOverlays).not.toHaveBeenCalled();
  });

  it("loads shape pack for new geometry and arrow tools", async () => {
    const shape = await import("@/components/charts/drawing/chart-shape-overlays");
    for (const tool of [
      "arrowMarker",
      "rotatedRect",
      "path",
      "circle",
      "arc",
      "curve",
      "doubleCurve",
    ] as const) {
      vi.mocked(shape.ensureShapeOverlays).mockClear();
      await ensureOverlaysForDrawingTool(tool, vi.fn());
      expect(shape.ensureShapeOverlays).toHaveBeenCalledOnce();
    }
  });

  it("loads annotate pack for plain text (simpleAnnotation)", async () => {
    const annotate = await import("@/components/charts/drawing/chart-annotate-overlays");
    vi.mocked(annotate.ensureAnnotateOverlays).mockClear();
    await ensureOverlaysForDrawingTool("simpleAnnotation", vi.fn());
    expect(annotate.ensureAnnotateOverlays).toHaveBeenCalledOnce();
  });

  it("loads measure pack for datePriceRange / anchoredVwap / measureRuler", async () => {
    const measure = await import("@/components/charts/drawing/chart-measure-overlays");
    vi.mocked(measure.ensureMeasureOverlays).mockClear();
    await ensureOverlaysForDrawingTool("datePriceRange", vi.fn());
    expect(measure.ensureMeasureOverlays).toHaveBeenCalledOnce();
    vi.mocked(measure.ensureMeasureOverlays).mockClear();
    await ensureOverlaysForDrawingTool("anchoredVwap", vi.fn());
    expect(measure.ensureMeasureOverlays).toHaveBeenCalledOnce();
    vi.mocked(measure.ensureMeasureOverlays).mockClear();
    await ensureOverlaysForDrawingTool("measureRuler", vi.fn());
    expect(measure.ensureMeasureOverlays).toHaveBeenCalledOnce();
  });

  it("loads position pack for longPosition / shortPosition", async () => {
    const position = await import(
      "@/components/charts/drawing/chart-position-overlays"
    );
    vi.mocked(position.ensurePositionOverlays).mockClear();
    await ensureOverlaysForDrawingTool("longPosition", vi.fn());
    expect(position.ensurePositionOverlays).toHaveBeenCalledOnce();
    vi.mocked(position.ensurePositionOverlays).mockClear();
    await ensureOverlaysForDrawingTool("shortPosition", vi.fn());
    expect(position.ensurePositionOverlays).toHaveBeenCalledOnce();
  });
});
