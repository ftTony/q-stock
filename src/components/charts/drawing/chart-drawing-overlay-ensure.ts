/**
 * Load only the custom overlay pack needed for a drawing tool.
 * Keeps trend / built-in fib / brush off the annotate+fib+shape fan-out.
 */

import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib
type RegisterOverlay = (template: any) => unknown;

const SHAPE_TOOLS = new Set<string>([
  "rect",
  "arrow",
  "highlighter",
  "arrowUp",
  "arrowDown",
  "ellipse",
  "triangle",
  "polyline",
]);

const FIB_CUSTOM_TOOLS = new Set<string>([
  "fibExtension",
  "fibFan",
  "fibTimezone",
]);

const ANNOTATE_CUSTOM_TOOLS = new Set<string>([
  "simpleAnnotation",
  "callout",
  "note",
  "signpost",
  "tradeLog",
]);

const MEASURE_CUSTOM_TOOLS = new Set<string>([
  "datePriceRange",
  "anchoredVwap",
]);

/** Register custom overlays required by `tool` (no-op for built-in KC tools). */
export async function ensureOverlaysForDrawingTool(
  tool: LiveDrawingToolId,
  registerOverlay: RegisterOverlay,
): Promise<void> {
  const jobs: Promise<void>[] = [];

  if (SHAPE_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-shape-overlays").then((m) => {
        m.ensureShapeOverlays(registerOverlay);
      }),
    );
  }
  if (FIB_CUSTOM_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-fib-overlays").then((m) => {
        m.ensureFibOverlays(registerOverlay);
      }),
    );
  }
  if (ANNOTATE_CUSTOM_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-annotate-overlays").then((m) => {
        m.ensureAnnotateOverlays(registerOverlay);
      }),
    );
  }
  if (MEASURE_CUSTOM_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-measure-overlays").then((m) => {
        m.ensureMeasureOverlays(registerOverlay);
      }),
    );
  }

  if (jobs.length === 0) return;
  await Promise.all(jobs);
}
