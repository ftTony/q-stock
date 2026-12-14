import { describe, expect, it, beforeEach } from "vitest";
import { cloneDefaultKeymap } from "@/lib/shortcuts/defaults";
import {
  actionForChord,
  findConflicts,
  mergeKeymap,
  validateBinding,
} from "@/lib/shortcuts/storage";

describe("shortcut keymap merge + conflict", () => {
  beforeEach(() => {
    // storage helpers that touch window are unused here
  });

  it("merges overrides onto defaults", () => {
    const map = mergeKeymap({ openPlan: "g" });
    expect(map.openPlan).toBe("g");
    expect(map.openTrade).toBe(cloneDefaultKeymap().openTrade);
  });

  it("detects duplicate chords", () => {
    const map = mergeKeymap({ openPlan: "o" }); // same as openTrade default
    const conflicts = findConflicts(map);
    expect(conflicts.some((c) => c.chord === "o")).toBe(true);
  });

  it("validateBinding rejects forbidden and conflicts", () => {
    const map = cloneDefaultKeymap();
    expect(validateBinding(map, "openPlan", "mod+r").ok).toBe(false);
    const clash = validateBinding(map, "openPlan", "o");
    expect(clash.ok).toBe(false);
    if (!clash.ok) expect(clash.conflictWith).toBe("openTrade");
    expect(validateBinding(map, "openPlan", "g").ok).toBe(true);
  });

  it("resolves action from chord", () => {
    const map = cloneDefaultKeymap();
    expect(actionForChord(map, "mod+k")).toBe("search");
    expect(actionForChord(map, "shift+/")).toBe("help");
    expect(actionForChord(map, "shift+1")).toBe("tabChart");
    expect(actionForChord(map, "shift+2")).toBe("tabDerivatives");
    expect(actionForChord(map, "shift+3")).toBe("tabFundamentals");
    expect(actionForChord(map, "shift+4")).toBe("tabStack4");
    expect(actionForChord(map, "shift+b")).toBe("toggleStackBottom");
    expect(actionForChord(map, "shift+d")).toBe("toggleDrawingTools");
    expect(actionForChord(map, "shift+f")).toBe("openScreener");
    expect(actionForChord(map, "shift+l")).toBe("toggleLayoutMode");
    expect(actionForChord(map, "zzz")).toBeNull();
  });

  it("default map has no conflicts", () => {
    expect(findConflicts(cloneDefaultKeymap())).toEqual([]);
  });
});
