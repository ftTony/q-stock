/**
 * Custom shape overlays (klinecharts has no built-in rect / arrow).
 * Register once at chart init; names match LiveDrawingToolId catalog ids.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

type Coord = { x: number; y: number };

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

/** Register `rect` + `arrow` overlay templates (idempotent). */
export function ensureShapeOverlays(registerOverlay: RegisterOverlay) {
  if (!registered.has("rect")) {
    registered.add("rect");
    registerOverlay({
      name: "rect",
      totalStep: 3,
      needDefaultPointFigure: true,
      needDefaultXAxisFigure: true,
      needDefaultYAxisFigure: true,
      createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
        buildRectFigures(coordinates),
    });
  }

  if (!registered.has("arrow")) {
    registered.add("arrow");
    registerOverlay({
      name: "arrow",
      totalStep: 3,
      needDefaultPointFigure: true,
      needDefaultXAxisFigure: true,
      needDefaultYAxisFigure: true,
      createPointFigures: ({ coordinates }: { coordinates: Coord[] }) =>
        buildArrowFigures(coordinates),
    });
  }
}
