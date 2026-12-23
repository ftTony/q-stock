/**
 * Fibonacci channel: P0–P1 base edge, P2 sets parallel width; fib parallels + soft bands.
 */

import {
  FIB_BAND_ALPHA,
  RETRACE_LEVELS,
  fibLevelLabelStyles,
  type Coord,
} from "@/components/charts/drawing/chart-fib-overlays";
import { hexToRgba } from "@/components/charts/drawing/chart-shape-fill";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

type FigureItem = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
  isCheckEvent?: boolean;
};

function extendEdge(
  a: Coord,
  b: Coord,
  bounding: { width: number; height: number },
): [Coord, Coord] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return [a, b];
  const scale = Math.max(
    2,
    Math.abs(bounding.width / (dx || 1e-6)),
    Math.abs(bounding.height / (dy || 1e-6)),
  );
  return [
    { x: a.x - dx * scale, y: a.y - dy * scale },
    { x: a.x + dx * scale, y: a.y + dy * scale },
  ];
}

/**
 * Build fib channel figures. Needs 3 coordinates; with 2 returns base preview line.
 */
export function buildFibChannelFigures(opts: {
  coordinates: Coord[];
  bounding: { width: number; height: number };
  bandAlpha?: number;
}): FigureItem[] {
  const { coordinates, bounding } = opts;
  const bandAlpha = opts.bandAlpha ?? FIB_BAND_ALPHA;
  if (coordinates.length < 2) return [];
  const p0 = coordinates[0]!;
  const p1 = coordinates[1]!;
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [];

  if (coordinates.length < 3) {
    const [a, b] = extendEdge(p0, p1, bounding);
    return [{ type: "line", attrs: { coordinates: [a, b] } }];
  }

  const p2 = coordinates[2]!;
  const nx = -dy / len;
  const ny = dx / len;
  const h = (p2.x - p0.x) * nx + (p2.y - p0.y) * ny;

  const edges = RETRACE_LEVELS.map((lv) => {
    const ox = nx * h * lv.ratio;
    const oy = ny * h * lv.ratio;
    const a = { x: p0.x + ox, y: p0.y + oy };
    const b = { x: p1.x + ox, y: p1.y + oy };
    const [ea, eb] = extendEdge(a, b, bounding);
    return { ...lv, a: ea, b: eb, mid: { x: (ea.x + eb.x) / 2, y: (ea.y + eb.y) / 2 } };
  });

  const figs: FigureItem[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const u = edges[i]!;
    const v = edges[i + 1]!;
    figs.push({
      type: "polygon",
      attrs: {
        coordinates: [u.a, u.b, v.b, v.a],
      },
      styles: { style: "fill", color: hexToRgba(u.color, bandAlpha) },
    });
  }
  for (const e of edges) {
    figs.push({
      type: "line",
      attrs: { coordinates: [e.a, e.b] },
      styles: { color: e.color, size: 1 },
    });
    figs.push({
      type: "text",
      isCheckEvent: false,
      attrs: {
        x: e.mid.x,
        y: e.mid.y,
        text: `${(e.ratio * 100).toFixed(1)}%`,
        baseline: "bottom",
      },
      styles: fibLevelLabelStyles(e.color),
    });
  }
  return figs;
}

export function ensureFibChannelOverlay(registerOverlay: RegisterOverlay) {
  registerOverlay({
    name: "fibChannel",
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({
      coordinates,
      bounding,
    }: {
      coordinates: Coord[];
      bounding: { width: number; height: number };
    }) => buildFibChannelFigures({ coordinates, bounding }),
  });
}
