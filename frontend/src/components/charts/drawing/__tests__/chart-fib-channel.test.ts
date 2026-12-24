import { describe, expect, it, vi } from "vitest";
import {
  buildFibChannelFigures,
  ensureFibChannelOverlay,
} from "@/components/charts/drawing/chart-fib-channel";
import { RETRACE_LEVELS } from "@/components/charts/drawing/chart-fib-overlays";

describe("chart-fib-channel", () => {
  it("preview with two points is a single base line", () => {
    const figs = buildFibChannelFigures({
      coordinates: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
      ],
      bounding: { width: 200, height: 100 },
    });
    expect(figs).toHaveLength(1);
    expect(figs[0]!.type).toBe("line");
  });

  it("three points emit bands + lines + labels for each retrace level", () => {
    const figs = buildFibChannelFigures({
      coordinates: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 0, y: 40 },
      ],
      bounding: { width: 200, height: 100 },
      bandAlpha: 0.14,
    });
    const bands = figs.filter((f) => f.type === "polygon");
    const lines = figs.filter((f) => f.type === "line");
    const texts = figs.filter((f) => f.type === "text");
    expect(bands).toHaveLength(RETRACE_LEVELS.length - 1);
    expect(lines).toHaveLength(RETRACE_LEVELS.length);
    expect(texts).toHaveLength(RETRACE_LEVELS.length);
    expect((texts[0]!.attrs as { text: string }).text).toMatch(/%$/);
  });

  it("ensureFibChannelOverlay registers fibChannel", () => {
    const registerOverlay = vi.fn();
    ensureFibChannelOverlay(registerOverlay);
    expect(registerOverlay.mock.calls[0]![0].name).toBe("fibChannel");
  });
});
