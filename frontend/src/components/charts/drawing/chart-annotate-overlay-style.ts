/** Shared palettes + figure style helpers for annotation overlays. */

export type AnnotatePalette = {
  fill: string;
  border: string;
  text: string;
  line: string;
};

export type AnnotateFillKind = "callout" | "note" | "signpost" | "tradeLog";

/** Terminal-safe palettes (no glow / purple wash). */
export const ANNOTATE_PALETTE = {
  callout: {
    // Match common TV-style callout wash (teal, see product screenshots).
    fill: "#0D9488",
    border: "#0F766E",
    text: "#F8FAFC",
    line: "#0D9488",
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
} as const satisfies Record<AnnotateFillKind, AnnotatePalette>;

/** Rough luminance — light fills get dark text. */
export function contrastInk(fill: string): string {
  const hex = fill.replace("#", "");
  if (hex.length < 6) return "#111827";
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return "#111827";
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#111827" : "#FFFFFF";
}

/** Callout pointer wash — keep chart readable under the wedge. */
export function colorWithAlpha(color: string, alpha: number): string {
  const a = Math.min(1, Math.max(0, alpha));
  const hex = color.replace("#", "").trim();
  if (hex.length >= 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if (![r, g, b].some((n) => Number.isNaN(n))) {
      return `rgba(${r},${g},${b},${a})`;
    }
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(color);
  if (m) return `rgba(${m[1]},${m[2]},${m[3]},${a})`;
  return color;
}

/** Merge override stroke/fill from overlay.styles onto the tool default. */
export function resolveAnnotatePalette(
  kind: AnnotateFillKind,
  styles?: {
    line?: { color?: string };
    rect?: { color?: string; borderColor?: string };
    text?: { color?: string };
  } | null,
): AnnotatePalette {
  const base = ANNOTATE_PALETTE[kind];
  const fill =
    typeof styles?.rect?.color === "string" && styles.rect.color
      ? styles.rect.color
      : base.fill;
  const border =
    (typeof styles?.rect?.borderColor === "string" && styles.rect.borderColor
      ? styles.rect.borderColor
      : null) ??
    (typeof styles?.line?.color === "string" && styles.line.color
      ? styles.line.color
      : null) ??
    base.border;
  const line =
    (typeof styles?.line?.color === "string" && styles.line.color
      ? styles.line.color
      : null) ??
    border ??
    base.line;
  const text =
    (typeof styles?.text?.color === "string" && styles.text.color
      ? styles.text.color
      : null) ?? contrastInk(fill);
  return { fill, border, text, line };
}

export function readOverlayText(extendData: unknown): string {
  if (typeof extendData === "string") return extendData;
  if (extendData == null || typeof extendData === "function") return "";
  return String(extendData);
}

export function annotateTextWidth(
  text: string,
  min = 40,
  size = 11,
): number {
  const perChar = Math.max(5, size * 0.62);
  return Math.max(min, Math.min(220, text.length * perChar + size + 8));
}

/** Clamp style-bar text size for annotation cards. */
export function resolveAnnotateTextSize(
  styles?: { text?: { size?: number } } | null,
  fallback = 12,
): number {
  const raw = styles?.text?.size;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
    return fallback;
  }
  return Math.round(Math.min(24, Math.max(8, raw)));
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
  // Card tools paint fill via rect/polygon — text itself must stay plate-less
  // or klinecharts default blue chip bleeds through the merge.
  return {
    color: p.text,
    size,
    backgroundColor: "transparent",
    borderColor: "transparent",
    borderSize: 0,
    paddingLeft: 0,
    paddingRight: 0,
    paddingTop: 0,
    paddingBottom: 0,
  };
}

export function annotateFillPoly(p: AnnotatePalette) {
  return {
    style: "fill" as const,
    color: p.fill,
    borderColor: p.border,
    borderSize: 1,
  };
}
