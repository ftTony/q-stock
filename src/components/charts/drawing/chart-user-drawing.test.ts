import { describe, expect, it } from "vitest";
import {
  annotationHasFill,
  buildOverlayStylePatch,
  isPlainTextAnnotation,
  readDrawingSelectionStyles,
  resolveDrawingAnchor,
} from "@/components/charts/drawing/chart-user-drawing";

describe("chart-user-drawing", () => {
  it("reads defaults when styles missing", () => {
    const s = readDrawingSelectionStyles({ id: "a", name: "segment" });
    expect(s.color).toBe("#2962FF");
    expect(s.size).toBe(1);
    expect(s.textSize).toBe(12);
    expect(s.lineStyle).toBe("solid");
    expect(s.lock).toBe(false);
    expect(s.text).toBe("");
    expect(s.kind).toBe("line");
    expect(s.hasFill).toBe(false);
    expect(s.plainText).toBe(false);
  });

  it("reads plain text styles without fill plate", () => {
    const s = readDrawingSelectionStyles({
      id: "a",
      name: "simpleAnnotation",
      lock: true,
      extendData: "笔记",
      styles: {
        line: { color: "#F23645", size: 2, style: "dashed" },
        text: { color: "#F23645", size: 16, backgroundColor: "transparent" },
      },
    });
    expect(s).toMatchObject({
      color: "#F23645",
      size: 2,
      textSize: 16,
      lineStyle: "dashed",
      lock: true,
      text: "笔记",
      kind: "text",
      hasFill: false,
      plainText: true,
    });
    expect(isPlainTextAnnotation("simpleAnnotation")).toBe(true);
  });

  it("reads callout fill from rect.color", () => {
    const s = readDrawingSelectionStyles({
      id: "c",
      name: "callout",
      styles: {
        line: { color: "#1E4BD8" },
        rect: { color: "#FFF4B8", borderColor: "#1E4BD8" },
        text: { color: "#111827", size: 12 },
      },
    });
    expect(s.hasFill).toBe(true);
    expect(s.fillColor).toBe("#FFF4B8");
    expect(s.color).toBe("#1E4BD8");
    expect(annotationHasFill("callout")).toBe(true);
  });

  it("builds transparent text plate for plain annotations", () => {
    const patch = buildOverlayStylePatch({
      color: "#2962FF",
      size: 1,
      textSize: 14,
      lineStyle: "solid",
      plainText: true,
    });
    expect(patch.text).toMatchObject({
      color: "#2962FF",
      size: 14,
      backgroundColor: "transparent",
      borderColor: "transparent",
    });
    expect(patch.rect).toMatchObject({
      color: "transparent",
      borderColor: "#2962FF",
    });
  });

  it("builds stroke + fill patch for filled annotations", () => {
    const patch = buildOverlayStylePatch({
      color: "#059669",
      size: 2,
      textSize: 12,
      lineStyle: "solid",
      fillColor: "#ECFDF5",
    });
    expect(patch.line).toMatchObject({ color: "#059669", size: 2 });
    expect(patch.rect).toMatchObject({
      color: "#ECFDF5",
      borderColor: "#059669",
      borderSize: 2,
    });
    expect(patch.text).toMatchObject({
      color: "#111827",
      backgroundColor: "transparent",
    });
  });

  it("builds style patch for overrideOverlay", () => {
    const patch = buildOverlayStylePatch({
      color: "#089981",
      size: 3,
      textSize: 14,
      lineStyle: "dashed",
    });
    expect(patch.line).toMatchObject({
      color: "#089981",
      size: 3,
      style: "dashed",
    });
    expect(patch.point).toMatchObject({
      color: "#FFFFFF",
      borderColor: "#089981",
      borderSize: 2,
    });
    expect(patch.text).toMatchObject({
      color: "#FFFFFF",
      size: 14,
      backgroundColor: "#089981",
      borderColor: "#089981",
    });
    expect(patch.rect).toMatchObject({ borderColor: "#089981", borderSize: 3 });
  });

  it("keeps axis chip ink readable on blue stroke plates", () => {
    const patch = buildOverlayStylePatch({
      color: "#2962FF",
      size: 1,
      textSize: 12,
      lineStyle: "solid",
    });
    expect(patch.text).toMatchObject({
      color: "#FFFFFF",
      backgroundColor: "#2962FF",
    });
  });

  it("resolves anchor from convertToPixel midpoint", () => {
    const chart = {
      convertToPixel: () => [
        { x: 10, y: 40 },
        { x: 30, y: 20 },
      ],
    };
    const el = {
      getBoundingClientRect: () => ({
        left: 100,
        top: 50,
        right: 0,
        bottom: 0,
        width: 0,
        height: 0,
        x: 100,
        y: 50,
        toJSON: () => ({}),
      }),
    } as HTMLElement;
    const anchor = resolveDrawingAnchor(
      chart as never,
      {
        id: "1",
        name: "segment",
        points: [
          { timestamp: 1, value: 1 },
          { timestamp: 2, value: 2 },
        ],
      },
      el,
    );
    expect(anchor.left).toBe(100 + 20);
    expect(anchor.top).toBe(50 + 20 - 8);
  });
});
