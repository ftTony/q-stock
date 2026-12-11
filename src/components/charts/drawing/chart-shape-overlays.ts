/**
 * Custom shape overlays (klinecharts lacks rect / arrow / ellipse / …).
 * Register once; names match LiveDrawingToolId catalog ids.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

export type Coord = { x: number; y: number };

export function buildRectFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  const a = coordinates[0];
  const b = coordinates[1];
  return [
    {
      type: "rect" as const,
      attrs: {
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        width: Math.abs(b.x - a.x),
        height: Math.abs(b.y - a.y),
      },
      styles: { style: "stroke" as const },
    },
  ];
}

export function buildArrowFigures(coordinates: Coord[], size = 10) {
  if (coordinates.length < 2) return [];
  const from = coordinates[0];
  const to = coordinates[1];
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const head = [
    to,
    {
      x: to.x - size * Math.cos(angle - Math.PI / 6),
      y: to.y - size * Math.sin(angle - Math.PI / 6),
    },
    {
      x: to.x - size * Math.cos(angle + Math.PI / 6),
      y: to.y - size * Math.sin(angle + Math.PI / 6),
    },
  ];
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [from, to] },
    },
    {
      type: "polygon" as const,
      attrs: { coordinates: head },
      styles: { style: "fill" as const },
    },
  ];
}

/** Freehand highlighter path (same geometry as brush; thicker styles on template). */
export function buildHighlighterFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  return [
    {
      type: "line" as const,
      attrs: { coordinates },
      styles: {
        smooth: false,
        lineCap: "round" as const,
        lineJoin: "round" as const,
        size: 14,
      },
    },
  ];
}

/** Vertical marker arrow; dir -1 = up, +1 = down. Tip at click point. */
export function buildArrowMarkerFigures(
  coordinates: Coord[],
  dir: -1 | 1,
  size = 18,
) {
  if (coordinates.length < 1) return [];
  const tip = coordinates[0];
  const shaftEnd = { x: tip.x, y: tip.y - dir * size * 1.5 };
  const head = [
    tip,
    {
      x: tip.x - size * 0.45,
      y: tip.y - dir * size * 0.55,
    },
    {
      x: tip.x + size * 0.45,
      y: tip.y - dir * size * 0.55,
    },
  ];
  return [
    {
      type: "line" as const,
      attrs: { coordinates: [tip, shaftEnd] },
    },
    {
      type: "polygon" as const,
      attrs: { coordinates: head },
      styles: { style: "fill" as const },
    },
  ];
}

/** Ellipse from two-point bounding box (polygon approximation). */
export function buildEllipseFigures(coordinates: Coord[], segments = 48) {
  if (coordinates.length < 2) return [];
  const a = coordinates[0];
  const b = coordinates[1];
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const rx = Math.abs(b.x - a.x) / 2;
  const ry = Math.abs(b.y - a.y) / 2;
  if (rx < 0.5 && ry < 0.5) return [];
  const pts: Coord[] = [];
  const n = Math.max(12, segments);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push({ x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) });
  }
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: pts },
      styles: { style: "stroke" as const },
    },
  ];
}

/** Free triangle from three corners. */
export function buildTriangleFigures(coordinates: Coord[]) {
  if (coordinates.length < 3) {
    if (coordinates.length === 2) {
      return [
        {
          type: "line" as const,
          attrs: { coordinates: [coordinates[0], coordinates[1]] },
        },
      ];
    }
    return [];
  }
  return [
    {
      type: "polygon" as const,
      attrs: {
        coordinates: [coordinates[0], coordinates[1], coordinates[2]],
      },
      styles: { style: "stroke" as const },
    },
  ];
}

/** Open polyline; finish early via double-click (klinecharts forceComplete). */
export function buildPolylineFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  return [
    {
      type: "line" as const,
      attrs: { coordinates },
      styles: {
        lineCap: "round" as const,
        lineJoin: "round" as const,
      },
    },
  ];
}

const POINT_DEFAULTS = {
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
} as const;

function registerOnce(
  name: string,
  registerOverlay: RegisterOverlay,
  template: Record<string, unknown>,
) {
  if (registered.has(name)) return;
  registered.add(name);
  registerOverlay({ name, ...template });
}

/** Register custom brush/shape overlays (idempotent). */
export function ensureShapeOverlays(registerOverlay: RegisterOverlay) {
  registerOnce("rect", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildRectFigures(coordinates),
  });

  registerOnce("arrow", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildArrowFigures(coordinates),
  });

  registerOnce("highlighter", registerOverlay, {
    totalStep: 2,
    drawingMode: "continuous",
    needDefaultPointFigure: false,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildHighlighterFigures(coordinates),
  });

  registerOnce("arrowUp", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 2,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildArrowMarkerFigures(coordinates, -1),
  });

  registerOnce("arrowDown", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 2,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildArrowMarkerFigures(coordinates, 1),
  });

  registerOnce("ellipse", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 3,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildEllipseFigures(coordinates),
  });

  registerOnce("triangle", registerOverlay, {
    ...POINT_DEFAULTS,
    totalStep: 4,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildTriangleFigures(coordinates),
  });

  registerOnce("polyline", registerOverlay, {
    ...POINT_DEFAULTS,
    // High step count; double-click forceCompletes early.
    totalStep: 50,
    createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
      buildPolylineFigures(coordinates),
  });
}
