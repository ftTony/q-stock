import type { Text } from "@codemirror/state";

type LintError = {
  message: string;
  line?: number;
  column?: number;
};

function isCommentOrBlank(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith("//")) return true;
  if (t.startsWith("/*") || t.startsWith("*")) return true;
  return false;
}

function firstCodeLineAtOrAfter(doc: Text, start: number): number | null {
  for (let i = Math.max(1, start); i <= doc.lines; i++) {
    if (!isCommentOrBlank(doc.line(i).text)) return i;
  }
  return null;
}

/** Prefer real code when the validator has no/weak location — never paint comments. */
export function diagnosticSpanForUserIndicatorError(
  doc: Text,
  error: LintError,
): { from: number; to: number } {
  let lineNo: number | null = null;
  let col = 1;

  if (error.line && error.line >= 1 && error.line <= doc.lines) {
    lineNo = error.line;
    col = Math.max(1, error.column ?? 1);
    // Stack/runtime errors often land on line 1 with no column — skip comments.
    if (error.column == null && isCommentOrBlank(doc.line(lineNo).text)) {
      lineNo = firstCodeLineAtOrAfter(doc, lineNo);
      col = 1;
    }
  } else {
    lineNo = firstCodeLineAtOrAfter(doc, 1);
  }

  if (lineNo == null) {
    return { from: 0, to: Math.min(doc.length, 1) };
  }

  const line = doc.line(lineNo);
  const from = Math.min(line.from + col - 1, line.to);
  return { from, to: Math.max(from + 1, line.to) };
}
