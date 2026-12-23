/**
 * Load only the custom overlay pack needed for a drawing tool.
 * Keeps trend / built-in fib / brush off the annotate+fib+shape fan-out.
 */

import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib
type RegisterOverlay = (template: any) => unknown;

/** Custom overlays registered by ensureShapeOverlays (not KC built-in brush). */
const SHAPE_PACK_TOOLS = new Set<string>([
  "highlighter",
  "arrowMarker",
  "arrow",
  "arrowUp",
  "arrowDown",
  "rect",
  "rotatedRect",
  "path",
  "circle",
  "ellipse",
  "triangle",
  "polyline",
  "arc",
  "curve",
  "doubleCurve",
]);

/** Retracement replaces stock KC template; others are custom-only. */
const FIB_TOOLS = new Set<string>([
  "fibonacciLine",
  "fibExtension",
  "fibFan",
  "fibTimezone",
  "fibChannel",
]);

const PRICE_ACTION_TOOLS = new Set<string>(["fairValueGap"]);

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
  "measureRuler",
]);

const POSITION_CUSTOM_TOOLS = new Set<string>([
  "longPosition",
  "shortPosition",
]);

/** Register custom / replaced overlays required by `tool`. */
export async function ensureOverlaysForDrawingTool(
  tool: LiveDrawingToolId,
  registerOverlay: RegisterOverlay,
): Promise<void> {
  const jobs: Promise<void>[] = [];

  if (SHAPE_PACK_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-shape-overlays").then((m) => {
        m.ensureShapeOverlays(registerOverlay);
      }),
    );
  }
  if (FIB_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-fib-overlays").then((m) => {
        m.ensureFibOverlays(registerOverlay);
      }),
    );
    // Sibling module (avoids cycle with fib-overlays constants).
    jobs.push(
      import("@/components/charts/drawing/chart-fib-channel").then((m) => {
        m.ensureFibChannelOverlay(registerOverlay);
      }),
    );
  }
  if (PRICE_ACTION_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-price-action-overlays").then(
        (m) => {
          m.ensurePriceActionOverlays(registerOverlay);
        },
      ),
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
  if (POSITION_CUSTOM_TOOLS.has(tool)) {
    jobs.push(
      import("@/components/charts/drawing/chart-position-overlays").then((m) => {
        m.ensurePositionOverlays(registerOverlay);
      }),
    );
  }

  if (jobs.length === 0) return;
  await Promise.all(jobs);
}
