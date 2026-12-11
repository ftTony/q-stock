import { describe, expect, it, vi } from "vitest";
import {
  overlayMagnetFields,
  shouldContinueAfterDrawEnd,
} from "@/components/charts/drawing/chart-drawing-interaction";
import {
  createUserDrawingOverlay,
  type UserDrawingChart,
} from "@/components/charts/drawing/chart-user-drawing";

describe("chart-drawing-interaction", () => {
  it("overlayMagnetFields uses weak magnet when on", () => {
    expect(overlayMagnetFields(false)).toEqual({ mode: "normal" });
    expect(overlayMagnetFields(true)).toEqual({
      mode: "weak_magnet",
      modeSensitivity: 8,
    });
  });

  it("shouldContinueAfterDrawEnd skips annotate and when continuous off", () => {
    expect(shouldContinueAfterDrawEnd("segment", true)).toBe(true);
    expect(shouldContinueAfterDrawEnd("segment", false)).toBe(false);
    expect(shouldContinueAfterDrawEnd("simpleAnnotation", true)).toBe(false);
    expect(shouldContinueAfterDrawEnd("note", true)).toBe(false);
    expect(shouldContinueAfterDrawEnd("simpleTag", true)).toBe(false);
  });

  it("createUserDrawingOverlay passes magnet mode", () => {
    const createOverlay = vi.fn();
    const chart = {
      createOverlay,
      overrideOverlay: vi.fn(),
      removeOverlay: vi.fn(),
      convertToPixel: vi.fn(),
    } as unknown as UserDrawingChart;
    createUserDrawingOverlay(
      chart,
      "segment",
      null,
      { onSelect: () => {}, onAnnotateEdit: () => {} },
      { magnet: true },
    );
    expect(createOverlay).toHaveBeenCalledTimes(1);
    expect(createOverlay.mock.calls[0][0]).toMatchObject({
      name: "segment",
      mode: "weak_magnet",
      modeSensitivity: 8,
    });
  });

  it("onDrawEnd requests continue for segment when continuous allowed", () => {
    const createOverlay = vi.fn();
    const onReadyForContinue = vi.fn();
    const chart = {
      createOverlay,
      overrideOverlay: vi.fn(),
      removeOverlay: vi.fn(),
      convertToPixel: vi.fn(),
    } as unknown as UserDrawingChart;
    createUserDrawingOverlay(
      chart,
      "horizontalStraightLine",
      null,
      { onSelect: () => {}, onAnnotateEdit: () => {} },
      { magnet: false, onReadyForContinue },
    );
    const cfg = createOverlay.mock.calls[0][0] as {
      onDrawEnd: (e: { overlay: { id: string; name: string } }) => void;
    };
    cfg.onDrawEnd({ overlay: { id: "x", name: "horizontalStraightLine" } });
    expect(onReadyForContinue).toHaveBeenCalledWith("horizontalStraightLine");
  });

  it("onDrawEnd does not continue for annotate tools", () => {
    const createOverlay = vi.fn();
    const onReadyForContinue = vi.fn();
    const onAnnotateEdit = vi.fn();
    const chart = {
      createOverlay,
      overrideOverlay: vi.fn(),
      removeOverlay: vi.fn(),
      convertToPixel: vi.fn(() => [{ x: 1, y: 2 }]),
    } as unknown as UserDrawingChart;
    createUserDrawingOverlay(
      chart,
      "note",
      null,
      { onSelect: () => {}, onAnnotateEdit },
      { onReadyForContinue },
    );
    const cfg = createOverlay.mock.calls[0][0] as {
      onDrawEnd: (e: { overlay: { id: string; name: string } }) => void;
    };
    cfg.onDrawEnd({ overlay: { id: "n", name: "note" } });
    expect(onAnnotateEdit).toHaveBeenCalled();
    expect(onReadyForContinue).not.toHaveBeenCalled();
  });
});
