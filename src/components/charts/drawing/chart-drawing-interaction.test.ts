import { describe, expect, it, vi } from "vitest";
import {
  cancelInProgressUserDrawings,
  isElevatedOverlayZLevel,
  isOverlayStillDrawing,
  normalizeUserDrawingHitState,
  overlayMagnetFields,
  shouldContinueAfterDrawEnd,
} from "@/components/charts/drawing/chart-drawing-interaction";
import {
  createUserDrawingOverlay,
  type DrawingChromeHandlers,
  type UserDrawingChart,
} from "@/components/charts/drawing/chart-user-drawing";
import { USER_DRAWINGS_GROUP } from "@/components/charts/candle-chart-trade-markers";

function mockHandlers(
  partial: Partial<DrawingChromeHandlers> = {},
): DrawingChromeHandlers {
  return {
    onSelect: partial.onSelect ?? (() => {}),
    onDeselectOverlay: partial.onDeselectOverlay ?? (() => {}),
    onAnnotateEdit: partial.onAnnotateEdit ?? (() => {}),
  };
}

function mockChart(
  partial: Partial<UserDrawingChart> & {
    createOverlay?: ReturnType<typeof vi.fn>;
  } = {},
): UserDrawingChart {
  return {
    createOverlay: partial.createOverlay ?? vi.fn(),
    overrideOverlay: partial.overrideOverlay ?? vi.fn(),
    removeOverlay: partial.removeOverlay ?? vi.fn(),
    convertToPixel: partial.convertToPixel ?? vi.fn(),
    getOverlays: partial.getOverlays ?? vi.fn(() => []),
  } as unknown as UserDrawingChart;
}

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
    expect(shouldContinueAfterDrawEnd("longPosition", true)).toBe(true);
    expect(shouldContinueAfterDrawEnd("measureRuler", true)).toBe(true);
  });

  it("isOverlayStillDrawing respects isDrawing / currentStep", () => {
    expect(isOverlayStillDrawing({ isDrawing: () => true })).toBe(true);
    expect(isOverlayStillDrawing({ isDrawing: () => false })).toBe(false);
    expect(isOverlayStillDrawing({ currentStep: 2 })).toBe(true);
    expect(isOverlayStillDrawing({ currentStep: -1 })).toBe(false);
  });

  it("cancelInProgressUserDrawings removes only in-progress overlays", () => {
    const removeOverlay = vi.fn();
    const getOverlays = vi.fn(() => [
      { id: "done", currentStep: -1 },
      { id: "wip", isDrawing: () => true },
    ]);
    const removed = cancelInProgressUserDrawings(
      { getOverlays, removeOverlay },
      USER_DRAWINGS_GROUP,
    );
    expect(removed).toEqual(["wip"]);
    expect(removeOverlay).toHaveBeenCalledWith({ id: "wip" });
    expect(getOverlays).toHaveBeenCalledWith({ groupId: USER_DRAWINGS_GROUP });
  });

  it("isElevatedOverlayZLevel detects hover MAX zLevel", () => {
    expect(isElevatedOverlayZLevel(2)).toBe(false);
    expect(isElevatedOverlayZLevel(Number.MAX_SAFE_INTEGER)).toBe(true);
  });

  it("normalizeUserDrawingHitState cancels progress and pins fixed zLevel", () => {
    const removeOverlay = vi.fn();
    const overrideOverlay = vi.fn();
    const getOverlays = vi.fn(() => [
      { id: "a", currentStep: -1, zLevel: Number.MAX_SAFE_INTEGER },
      { id: "b", currentStep: -1, zLevel: 1 },
      { id: "wip", isDrawing: () => true },
    ]);
    const removed = normalizeUserDrawingHitState(
      { getOverlays, removeOverlay, overrideOverlay },
      USER_DRAWINGS_GROUP,
    );
    expect(removed).toEqual(["wip"]);
    expect(overrideOverlay).toHaveBeenCalledWith({
      id: "a",
      zLevel: 0,
      fixedZLevel: true,
    });
    expect(overrideOverlay).toHaveBeenCalledWith({
      id: "b",
      zLevel: 1,
      fixedZLevel: true,
    });
  });

  it("createUserDrawingOverlay cancels in-progress then passes magnet mode", () => {
    const createOverlay = vi.fn();
    const removeOverlay = vi.fn();
    const getOverlays = vi.fn(() => [
      { id: "stale", name: "segment", isDrawing: () => true },
    ]);
    const chart = mockChart({ createOverlay, removeOverlay, getOverlays });
    createUserDrawingOverlay(chart, "segment", null, mockHandlers(), {
      magnet: true,
    });
    expect(removeOverlay).toHaveBeenCalledWith({ id: "stale" });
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
    const chart = mockChart({ createOverlay });
    createUserDrawingOverlay(
      chart,
      "horizontalStraightLine",
      null,
      mockHandlers(),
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
    const chart = mockChart({
      createOverlay,
      convertToPixel: vi.fn(() => [{ x: 1, y: 2 }]),
    });
    createUserDrawingOverlay(
      chart,
      "note",
      null,
      mockHandlers({ onAnnotateEdit }),
      { onReadyForContinue },
    );
    const cfg = createOverlay.mock.calls[0][0] as {
      onDrawEnd: (e: { overlay: { id: string; name: string } }) => void;
    };
    cfg.onDrawEnd({ overlay: { id: "n", name: "note" } });
    expect(onAnnotateEdit).toHaveBeenCalled();
    expect(onReadyForContinue).not.toHaveBeenCalled();
  });

  it("onDeselected only reports overlay id (safe chrome clear)", () => {
    const createOverlay = vi.fn();
    const onDeselectOverlay = vi.fn();
    const chart = mockChart({ createOverlay });
    createUserDrawingOverlay(
      chart,
      "segment",
      null,
      mockHandlers({ onDeselectOverlay }),
    );
    const cfg = createOverlay.mock.calls[0][0] as {
      onDeselected: (e: { overlay: { id: string } }) => void;
    };
    cfg.onDeselected({ overlay: { id: "seg-1" } });
    expect(onDeselectOverlay).toHaveBeenCalledWith("seg-1");
  });

  it("createUserDrawingOverlay wraps createPointFigures with hit pads immediately", () => {
    const overlayId = `hit-wrap-${Math.random().toString(36).slice(2)}`;
    const createOverlay = vi.fn(() => overlayId);
    const overrideOverlay = vi.fn();
    const getOverlays = vi.fn(() => [
      {
        id: overlayId,
        name: "segment",
        currentStep: -1,
        zLevel: 0,
        createPointFigures: () => [{ type: "line", attrs: {} }],
      },
    ]);
    const chart = mockChart({ createOverlay, overrideOverlay, getOverlays });
    createUserDrawingOverlay(chart, "segment", null, mockHandlers());
    const wrapCall = overrideOverlay.mock.calls.find(
      (c) =>
        c[0]?.id === overlayId &&
        typeof c[0]?.createPointFigures === "function",
    );
    expect(wrapCall).toBeTruthy();
    const wrapped = wrapCall?.[0].createPointFigures as (ctx: {
      coordinates: Array<{ x: number; y: number }>;
    }) => Array<{ type: string; attrs?: { r?: number } }>;
    const figs = wrapped({
      coordinates: [
        { x: 10, y: 20 },
        { x: 30, y: 40 },
      ],
    });
    expect(figs.some((f) => f.type === "line")).toBe(true);
    expect(figs.filter((f) => f.type === "circle").length).toBeGreaterThan(2);
  });
});
