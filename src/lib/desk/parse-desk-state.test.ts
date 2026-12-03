import { describe, expect, it } from "vitest";
import {
  DESK_CHART_WIDGET_CAP,
  DESK_LAYOUT_CAP,
  DESK_WIDGET_CAP,
} from "@/lib/desk/limits";
import { parseDeskState } from "@/lib/desk/parse-desk-state";
import { createDeskPreset } from "@/lib/desk/presets";

describe("parseDeskState", () => {
  it("returns empty on corrupt input", () => {
    expect(parseDeskState(null).layouts).toEqual([]);
    expect(parseDeskState("nope").layouts).toEqual([]);
    expect(parseDeskState({ layouts: "x" }).layouts).toEqual([]);
  });

  it("caps layouts and restores active id", () => {
    const layouts = Array.from({ length: DESK_LAYOUT_CAP + 3 }, (_, i) => ({
      id: `l${i}`,
      name: `L${i}`,
      widgets: [],
      grid: [],
    }));
    const parsed = parseDeskState({
      v: 1,
      layouts,
      activeLayoutId: "l0",
    });
    expect(parsed.layouts).toHaveLength(DESK_LAYOUT_CAP);
    expect(parsed.activeLayoutId).toBe("l0");
  });

  it("drops unknown active id to first layout", () => {
    const parsed = parseDeskState({
      layouts: [{ id: "a", name: "A", widgets: [], grid: [] }],
      activeLayoutId: "missing",
    });
    expect(parsed.activeLayoutId).toBe("a");
  });

  it("caps widgets and charts", () => {
    const widgets = Array.from({ length: DESK_WIDGET_CAP + 2 }, (_, i) => ({
      id: `w${i}`,
      type: i < DESK_CHART_WIDGET_CAP + 2 ? "chart" : "quote",
      symbol: "AAPL",
      assetType: "stock",
    }));
    const parsed = parseDeskState({
      layouts: [
        {
          id: "a",
          name: "A",
          widgets,
          grid: widgets.map((w, i) => ({
            i: w.id,
            x: 0,
            y: i,
            w: 4,
            h: 4,
          })),
        },
      ],
      activeLayoutId: "a",
    });
    const layout = parsed.layouts[0]!;
    expect(layout.widgets.length).toBeLessThanOrEqual(DESK_WIDGET_CAP);
    expect(layout.widgets.filter((w) => w.type === "chart").length).toBe(
      DESK_CHART_WIDGET_CAP,
    );
  });
});

describe("createDeskPreset", () => {
  it("blank has no widgets", () => {
    const layout = createDeskPreset("blank", "Empty");
    expect(layout.widgets).toEqual([]);
    expect(layout.name).toBe("Empty");
  });

  it("securities has chart + quote", () => {
    const layout = createDeskPreset("securities", "Trade");
    expect(layout.widgets.map((w) => w.type).sort()).toEqual([
      "chart",
      "quote",
    ]);
    expect(layout.grid).toHaveLength(2);
  });

  it("multi-symbol stays within chart cap", () => {
    const layout = createDeskPreset("multi-symbol", "Multi");
    expect(layout.widgets.filter((w) => w.type === "chart").length).toBeLessThanOrEqual(
      DESK_CHART_WIDGET_CAP,
    );
  });
});
