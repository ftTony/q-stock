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

describe("ensureOverlaysForDrawingTool", () => {
  it("skips packs for built-in trend tools", async () => {
    const shape = await import("@/components/charts/drawing/chart-shape-overlays");
    const fib = await import("@/components/charts/drawing/chart-fib-overlays");
    const annotate = await import("@/components/charts/drawing/chart-annotate-overlays");
    const measure = await import("@/components/charts/drawing/chart-measure-overlays");
    await ensureOverlaysForDrawingTool("segment", vi.fn());
    expect(shape.ensureShapeOverlays).not.toHaveBeenCalled();
    expect(fib.ensureFibOverlays).not.toHaveBeenCalled();
    expect(annotate.ensureAnnotateOverlays).not.toHaveBeenCalled();
    expect(measure.ensureMeasureOverlays).not.toHaveBeenCalled();
  });

  it("loads only fib pack for fibExtension", async () => {
    const shape = await import("@/components/charts/drawing/chart-shape-overlays");
    const fib = await import("@/components/charts/drawing/chart-fib-overlays");
    const annotate = await import("@/components/charts/drawing/chart-annotate-overlays");
    vi.mocked(shape.ensureShapeOverlays).mockClear();
    vi.mocked(fib.ensureFibOverlays).mockClear();
    vi.mocked(annotate.ensureAnnotateOverlays).mockClear();

    await ensureOverlaysForDrawingTool("fibExtension", vi.fn());
    expect(fib.ensureFibOverlays).toHaveBeenCalledOnce();
    expect(shape.ensureShapeOverlays).not.toHaveBeenCalled();
    expect(annotate.ensureAnnotateOverlays).not.toHaveBeenCalled();
  });

  it("loads annotate pack for plain text (simpleAnnotation)", async () => {
    const annotate = await import("@/components/charts/drawing/chart-annotate-overlays");
    vi.mocked(annotate.ensureAnnotateOverlays).mockClear();
    await ensureOverlaysForDrawingTool("simpleAnnotation", vi.fn());
    expect(annotate.ensureAnnotateOverlays).toHaveBeenCalledOnce();
  });

  it("loads measure pack for datePriceRange / anchoredVwap", async () => {
    const measure = await import("@/components/charts/drawing/chart-measure-overlays");
    vi.mocked(measure.ensureMeasureOverlays).mockClear();
    await ensureOverlaysForDrawingTool("datePriceRange", vi.fn());
    expect(measure.ensureMeasureOverlays).toHaveBeenCalledOnce();
    vi.mocked(measure.ensureMeasureOverlays).mockClear();
    await ensureOverlaysForDrawingTool("anchoredVwap", vi.fn());
    expect(measure.ensureMeasureOverlays).toHaveBeenCalledOnce();
  });
});
