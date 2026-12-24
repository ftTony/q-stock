import { describe, expect, it } from "vitest";
import { chordLabelForAction } from "@/lib/shortcuts/chord-label-for-action";

describe("chordLabelForAction", () => {
  it("labels default layout / drawing / help chords on Win-style", () => {
    expect(chordLabelForAction("toggleLayoutMode", false).toLowerCase()).toBe(
      "shift+l",
    );
    expect(chordLabelForAction("toggleDrawingTools", false).toLowerCase()).toBe(
      "shift+d",
    );
    expect(chordLabelForAction("help", false).toLowerCase()).toContain("shift");
    expect(chordLabelForAction("help", false)).toMatch(/\//);
    expect(chordLabelForAction("recentPrev", false).toLowerCase()).toBe(
      "alt+[",
    );
    expect(chordLabelForAction("recentNext", false).toLowerCase()).toBe(
      "alt+]",
    );
  });
});
