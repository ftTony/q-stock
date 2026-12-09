/** Shared palettes + figure style helpers for annotation overlays. */

export type AnnotatePalette = {
  fill: string;
  border: string;
  text: string;
  line: string;
};

/** Terminal-safe palettes (no glow / purple wash). */
export const ANNOTATE_PALETTE = {
  callout: {
    fill: "#2962FF",
    border: "#1E4BD8",
    text: "#FFFFFF",
    line: "#2962FF",
  },
  note: {
    fill: "#FFF4B8",
    border: "#C9A227",
    text: "#5C4A12",
    line: "#C9A227",
  },
  signpost: {
    fill: "#ECFDF5",
    border: "#059669",
    text: "#065F46",
    line: "#059669",
  },
  tradeLog: {
    fill: "#FEF2F2",
    border: "#DC2626",
    text: "#991B1B",
    line: "#DC2626",
  },
} as const satisfies Record<string, AnnotatePalette>;

export function readOverlayText(extendData: unknown): string {
  if (typeof extendData === "string") return extendData;
  if (extendData == null || typeof extendData === "function") return "";
  return String(extendData);
}

export function annotateTextWidth(text: string, min = 40): number {
  return Math.max(min, Math.min(180, text.length * 7 + 18));
}

export function annotateLabel(text: string, fallback: string): string {
  const t = text.trim();
  return t.length > 0 ? t : fallback;
}

export function annotateRectStyle(p: AnnotatePalette, radius = 2) {
  return {
    style: "stroke_fill" as const,
    color: p.fill,
    borderColor: p.border,
    borderSize: 1,
    borderRadius: radius,
  };
}

export function annotateLineStyle(p: AnnotatePalette, dashed = false) {
  return {
    color: p.line,
    size: 1,
    style: (dashed ? "dashed" : "solid") as "dashed" | "solid",
  };
}

export function annotateTextStyle(p: AnnotatePalette, size = 11) {
  return { color: p.text, size };
}

export function annotateFillPoly(p: AnnotatePalette) {
  return {
    style: "fill" as const,
    color: p.fill,
    borderColor: p.border,
    borderSize: 1,
  };
}
