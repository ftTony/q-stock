import { describe, expect, it } from "vitest";
import {
  annotateTextStyle,
  colorWithAlpha,
  contrastInk,
  resolveAnnotatePalette,
  resolveAnnotateTextSize,
} from "@/components/charts/drawing/chart-annotate-overlay-style";

describe("chart-annotate-overlay-style", () => {
  it("resolves fill override from rect.color", () => {
    const p = resolveAnnotatePalette("note", {
      rect: { color: "#FFFFFF", borderColor: "#C9A227" },
      line: { color: "#C9A227" },
    });
    expect(p.fill).toBe("#FFFFFF");
    expect(p.border).toBe("#C9A227");
    expect(p.text).toBe(contrastInk("#FFFFFF"));
  });

  it("keeps annotation text plate-less", () => {
    expect(annotateTextStyle({ fill: "#2962FF", border: "#1E4BD8", text: "#fff", line: "#2962FF" }))
      .toMatchObject({
        backgroundColor: "transparent",
        borderSize: 0,
      });
  });

  it("clamps style-bar text size", () => {
    expect(resolveAnnotateTextSize({ text: { size: 16 } })).toBe(16);
    expect(resolveAnnotateTextSize({ text: { size: 3 } })).toBe(8);
    expect(resolveAnnotateTextSize(null)).toBe(12);
  });
});

