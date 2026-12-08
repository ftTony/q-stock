import { describe, expect, it } from "vitest";
import {
  buildOverlayStylePatch,
  readDrawingSelectionStyles,
  resolveDrawingAnchor,
} from "@/components/charts/chart-user-drawing";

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
  });

  it("reads line styles and extendData text", () => {
    const s = readDrawingSelectionStyles({
      id: "a",
      name: "simpleAnnotation",
      lock: true,
      extendData: "笔记",
      styles: {
        line: { color: "#F23645", size: 2, style: "dashed" },
        text: { color: "#F23645", size: 16 },
      },
    });
    expect(s).toEqual({
      color: "#F23645",
      size: 2,
      textSize: 16,
      lineStyle: "dashed",
      lock: true,
      text: "笔记",
      kind: "text",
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
    expect(patch.point).toMatchObject({ color: "#089981" });
    expect(patch.text).toMatchObject({ color: "#089981", size: 14 });
    expect(patch.rect).toMatchObject({ borderColor: "#089981", borderSize: 3 });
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
        points: [{ timestamp: 1, value: 1 }, { timestamp: 2, value: 2 }],
      },
      el,
    );
    expect(anchor.left).toBe(100 + 20);
    expect(anchor.top).toBe(50 + 20 - 8);
  });
});
