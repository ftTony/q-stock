/**
 * Arc / curve / double-curve figure builders.
 */

import {
  hexToRgba,
  SHAPE_FILL_ALPHA,
  type ShapeFillOpts,
} from "@/components/charts/drawing/chart-shape-fill";

type Coord = { x: number; y: number };

type FigureItem = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
};

function dist(a: Coord, b: Coord) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function sampleQuad(p0: Coord, p1: Coord, p2: Coord, n = 24): Coord[] {
  const pts: Coord[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    });
  }
  return pts;
}

function sampleCubic(
  p0: Coord,
  p1: Coord,
  p2: Coord,
  p3: Coord,
  n = 32,
): Coord[] {
  const pts: Coord[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({
      x:
        u * u * u * p0.x +
        3 * u * u * t * p1.x +
        3 * u * t * t * p2.x +
        t * t * t * p3.x,
      y:
        u * u * u * p0.y +
        3 * u * u * t * p1.y +
        3 * u * t * t * p2.y +
        t * t * t * p3.y,
    });
  }
  return pts;
}

function circumcenter(a: Coord, b: Coord, c: Coord): Coord | null {
  const d =
    2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
}

function sampleArcRing(
  o: Coord,
  r: number,
  startAngle: number,
  endAngle: number,
  segments = 48,
): Coord[] {
  const twoPi = Math.PI * 2;
  let span = (endAngle - startAngle + twoPi) % twoPi;
  if (span < 1e-6) span = twoPi;
  const n = Math.max(8, segments);
  const pts: Coord[] = [];
  for (let i = 0; i <= n; i++) {
    const t = startAngle + (span * i) / n;
    pts.push({ x: o.x + r * Math.cos(t), y: o.y + r * Math.sin(t) });
  }
  return pts;
}

/** Arc through 3 points; soft fill between curve and chord. */
export function buildArcFigures(
  coordinates: Coord[],
  opts?: ShapeFillOpts,
): FigureItem[] {
  if (coordinates.length < 2) return [];
  if (coordinates.length < 3) {
    return [
      {
        type: "line" as const,
        attrs: { coordinates: [coordinates[0]!, coordinates[1]!] },
      },
    ];
  }
  const a = coordinates[0]!;
  const b = coordinates[1]!;
  const c = coordinates[2]!;
  const o = circumcenter(a, b, c);
  if (!o) {
    return [
      {
        type: "line" as const,
        attrs: { coordinates: [a, b, c] },
      },
    ];
  }
  const r = dist(o, a);
  const a0 = Math.atan2(a.y - o.y, a.x - o.x);
  const a1 = Math.atan2(b.y - o.y, b.x - o.x);
  const a2 = Math.atan2(c.y - o.y, c.x - o.x);
  const ccw = (x: number, y: number, z: number) => {
    const d1 = (y - x + Math.PI * 2) % (Math.PI * 2);
    const d2 = (z - x + Math.PI * 2) % (Math.PI * 2);
    return d1 <= d2;
  };
  const useCcw = ccw(a0, a1, a2);
  const startAngle = useCcw ? a0 : a2;
  const endAngle = useCcw ? a2 : a0;
  const stroke = opts?.color?.trim() || "#2962FF";
  const fill = hexToRgba(stroke, opts?.fillAlpha ?? SHAPE_FILL_ALPHA);
  const ring = sampleArcRing(o, r, startAngle, endAngle);
  return [
    {
      type: "polygon" as const,
      attrs: { coordinates: ring },
      styles: { style: "fill" as const, color: fill },
    },
    {
      type: "arc" as const,
      attrs: { x: o.x, y: o.y, r, startAngle, endAngle },
    },
  ];
}

/** Quadratic curve: start, control, end. */
export function buildCurveFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  if (coordinates.length < 3) {
    return [
      {
        type: "line" as const,
        attrs: { coordinates: [coordinates[0]!, coordinates[1]!] },
      },
    ];
  }
  const pts = sampleQuad(coordinates[0]!, coordinates[1]!, coordinates[2]!);
  return [
    {
      type: "line" as const,
      attrs: { coordinates: pts },
      styles: {
        lineCap: "round" as const,
        lineJoin: "round" as const,
      },
    },
  ];
}

/** Double curve: cubic through start, cp1, cp2, end. */
export function buildDoubleCurveFigures(coordinates: Coord[]) {
  if (coordinates.length < 2) return [];
  if (coordinates.length < 4) {
    return buildCurveFigures(coordinates);
  }
  const pts = sampleCubic(
    coordinates[0]!,
    coordinates[1]!,
    coordinates[2]!,
    coordinates[3]!,
  );
  return [
    {
      type: "line" as const,
      attrs: { coordinates: pts },
      styles: {
        lineCap: "round" as const,
        lineJoin: "round" as const,
      },
    },
  ];
}
