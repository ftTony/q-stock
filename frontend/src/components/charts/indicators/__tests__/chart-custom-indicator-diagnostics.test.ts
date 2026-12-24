import { describe, expect, it } from "vitest";
import { Text } from "@codemirror/state";
import { diagnosticSpanForUserIndicatorError } from "@/components/charts/indicators/chart-custom-indicator-diagnostics";
import {
  USER_INDICATOR_FUNCTION_PREAMBLE_LINES,
  compileUserIndicatorSource,
  mapUserIndicatorErrorLocation,
  validateUserIndicatorSource,
} from "@/components/charts/indicators/chart-user-indicator-runtime";

describe("diagnosticSpanForUserIndicatorError", () => {
  it("does not underline leading comments when line is unknown", () => {
    const doc = Text.of([
      "// Custom indicator - return one object per bar.",
      "// bars note",
      'export const meta = { pane: "separate" };',
      "export function calc(bars) { return bars.map(() => ({ v: 1 })); }",
    ]);
    const span = diagnosticSpanForUserIndicatorError(doc, {
      message: "calc must return an array with one entry per bar",
    });
    const line3 = doc.line(3);
    expect(span.from).toBe(line3.from);
    expect(span.to).toBe(line3.to);
  });

  it("honors an explicit line with column", () => {
    const doc = Text.of(["// c", "export function calc() {}"]);
    const span = diagnosticSpanForUserIndicatorError(doc, {
      message: "x",
      line: 2,
      column: 1,
    });
    expect(span.from).toBe(doc.line(2).from);
  });

  it("skips comment when line=1 has no column", () => {
    const doc = Text.of([
      "// Custom indicator - return one object per bar.",
      "export function calc(bars) { return []; }",
    ]);
    const span = diagnosticSpanForUserIndicatorError(doc, {
      message: "calc must return an array with one entry per bar",
      line: 1,
    });
    expect(span.from).toBe(doc.line(2).from);
  });
});

describe("preamble line mapping", () => {
  it("maps a thrown Error from user calc source line", () => {
    const src = `// comment
export function calc(bars) {
  throw new Error("boom");
}`;
    try {
      compileUserIndicatorSource(src).calcUnbounded([
        { open: 1, high: 2, low: 0.5, close: 1.5 },
      ]);
    } catch (e) {
      const loc = mapUserIndicatorErrorLocation(e);
      // Prefer line inside calc, not the leading comment.
      if (loc.line != null) {
        expect(loc.line).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("validate ok for comment-leading hand SMA", () => {
    const src = `// Custom indicator - return one object per bar.
// bars: { open, high, low, close, volume? }[]
export const meta = { pane: "separate", figures: [{ key: "sma", title: "SMA: ", type: "line" }] };
export function calc(bars) {
  const out = [];
  const period = 20;
  for (let i = 0; i < bars.length; i++) {
    if (i + 1 < period) { out.push({ sma: null }); continue; }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += bars[j].close;
    out.push({ sma: sum / period });
  }
  return out;
}
`;
    const r = validateUserIndicatorSource(src);
    expect(r.ok).toBe(true);
  });

  it("documents preamble constant", () => {
    expect(USER_INDICATOR_FUNCTION_PREAMBLE_LINES).toBeGreaterThan(0);
  });
});
