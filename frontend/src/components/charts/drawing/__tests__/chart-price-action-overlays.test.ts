import { describe, expect, it, vi } from "vitest";
import {
  buildFairValueGapFigures,
  ensurePriceActionOverlays,
} from "@/components/charts/drawing/chart-price-action-overlays";

describe("chart-price-action-overlays", () => {
  it("buildFairValueGapFigures draws soft rect + FVG label", () => {
    const figs = buildFairValueGapFigures([
      { x: 10, y: 40 },
      { x: 50, y: 10 },
    ]);
    expect(figs[0]!.type).toBe("rect");
    expect((figs[0]!.styles as { style: string }).style).toBe("stroke_fill");
    expect((figs[1]!.attrs as { text: string }).text).toBe("FVG");
  });

  it("returns empty with one point", () => {
    expect(buildFairValueGapFigures([{ x: 0, y: 0 }])).toEqual([]);
  });

  it("ensurePriceActionOverlays registers fairValueGap", () => {
    const registerOverlay = vi.fn();
    ensurePriceActionOverlays(registerOverlay);
    ensurePriceActionOverlays(registerOverlay);
    expect(
      registerOverlay.mock.calls.map((c) => c[0]?.name),
    ).toEqual(["fairValueGap", "fairValueGap"]);
  });
});
