import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chordsEqual,
  eventToChord,
  formatChordLabel,
  isForbiddenChord,
} from "@/lib/shortcuts/chord";

function fakeEvent(
  partial: Partial<KeyboardEvent> & { key: string },
): KeyboardEvent {
  return {
    key: partial.key,
    code: partial.code ?? "",
    ctrlKey: partial.ctrlKey ?? false,
    metaKey: partial.metaKey ?? false,
    altKey: partial.altKey ?? false,
    shiftKey: partial.shiftKey ?? false,
  } as KeyboardEvent;
}

describe("eventToChord", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ignores bare modifiers", () => {
    expect(eventToChord(fakeEvent({ key: "Control", ctrlKey: true }))).toBeNull();
    expect(eventToChord(fakeEvent({ key: "Shift", shiftKey: true }))).toBeNull();
  });

  it("builds simple and mod chords", () => {
    vi.stubGlobal("navigator", { platform: "Linux x86_64", userAgent: "Linux" });
    expect(eventToChord(fakeEvent({ key: "p" }))).toBe("p");
    expect(eventToChord(fakeEvent({ key: "K", ctrlKey: true }))).toBe("mod+k");
    expect(eventToChord(fakeEvent({ key: "/", shiftKey: true }))).toBe("shift+/");
    expect(eventToChord(fakeEvent({ key: "\\", }))).toBe("backslash");
  });

  it("maps Meta to mod and leaves Ctrl as ctrl on macOS", () => {
    vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: "Macintosh" });
    expect(
      eventToChord(fakeEvent({ key: "k", metaKey: true })),
    ).toBe("mod+k");
    expect(
      eventToChord(fakeEvent({ key: "k", ctrlKey: true })),
    ).toBe("ctrl+k");
  });

  it("keeps Shift+digit as shift+N (not shift+!)", () => {
    expect(
      eventToChord(
        fakeEvent({ key: "!", code: "Digit1", shiftKey: true }),
      ),
    ).toBe("shift+1");
    expect(
      eventToChord(
        fakeEvent({ key: "@", code: "Digit2", shiftKey: true }),
      ),
    ).toBe("shift+2");
    expect(
      eventToChord(fakeEvent({ key: "1", code: "Digit1" })),
    ).toBe("1");
  });

  it("keeps Alt+bracket via code (not Option glyph)", () => {
    expect(
      eventToChord(
        fakeEvent({ key: "“", code: "BracketLeft", altKey: true }),
      ),
    ).toBe("alt+[");
    expect(
      eventToChord(
        fakeEvent({ key: "‘", code: "BracketRight", altKey: true }),
      ),
    ).toBe("alt+]");
  });
});

describe("forbidden + format", () => {
  it("blocks browser refresh chords", () => {
    expect(isForbiddenChord("mod+r")).toBe(true);
    expect(isForbiddenChord("f5")).toBe(true);
    expect(isForbiddenChord("mod+k")).toBe(false);
  });

  it("formats for display", () => {
    expect(formatChordLabel("mod+k", false)).toBe("Ctrl+K");
    expect(formatChordLabel("mod+k", true)).toBe("⌘K");
    expect(formatChordLabel("shift+/", true)).toContain("⇧");
  });

  it("compares case-insensitively", () => {
    expect(chordsEqual("Mod+K", "mod+k")).toBe(true);
  });
});
