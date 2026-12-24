/**
 * Fibonacci overlays: retracement (replaces KC fibonacciLine with soft bands),
 * extension / fan / timezone. Names match LiveDrawingToolId.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

export type Coord = { x: number; y: number };
export type FibPoint = { value?: number };

/** Soft TV-like band opacity (~80% transparent). */
export const FIB_BAND_ALPHA = 0.14;

/**
 * Retracement levels (KC order: 100% → 0%). Hex used for line tint + band fill.
 * Calm pastels — not neon rainbow blocks.
 */
export const RETRACE_LEVELS = [
  { ratio: 1, color: "#2962FF" },
  { ratio: 0.786, color: "#F23645" },
  { ratio: 0.618, color: "#FF9800" },
  { ratio: 0.5, color: "#089981" },
  { ratio: 0.382, color: "#4CAF50" },
  { ratio: 0.236, color: "#00BCD4" },
  { ratio: 0, color: "#787B86" },
] as const;

const EXT_LEVELS = [
  { ratio: 0, color: "#787B86" },
  { ratio: 0.382, color: "#4CAF50" },
  { ratio: 0.5, color: "#089981" },
  { ratio: 0.618, color: "#FF9800" },
  { ratio: 1, color: "#2962FF" },
  { ratio: 1.272, color: "#9C27B0" },
  { ratio: 1.618, color: "#F23645" },
  { ratio: 2.618, color: "#E91E63" },
] as const;

const FAN_RATIOS = [0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;
const TIME_FIBS = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89] as const;

type LineAttrs = { coordinates: Coord[] };
type TextAttrs = {
  x: number;
  y: number;
  text: string;
  baseline?: string;
};

type FigureItem = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
  isCheckEvent?: boolean;
  ignoreEvent?: boolean;
};

function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(128,128,128,${alpha})`;
  const n = parseInt(m[1]!, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function formatLevel(
  value: number,
  ratio: number,
  precision: number,
): string {
  const p = Math.max(0, Math.min(8, precision));
  return `${value.toFixed(p)} (${(ratio * 100).toFixed(1)}%)`;
}

/**
 * Level labels: transparent plate + tinted ink.
 * Must clear overlay.text.backgroundColor (stroke color) or ink sits on a
 * solid red chip and becomes unreadable.
 */
export function fibLevelLabelStyles(levelColor: string) {
  return {
    color: levelColor,
    size: 11,
    weight: "500" as const,
    family: "sans-serif",
    backgroundColor: "transparent",
    borderColor: "transparent",
    borderSize: 0,
    borderRadius: 0,
    paddingLeft: 2,
    paddingRight: 2,
    paddingTop: 0,
    paddingBottom: 0,
  };
}

/** Horizontal band between two y levels (full pane width). */
function bandPolygon(
  startX: number,
  endX: number,
  y0: number,
  y1: number,
  fill: string,
): FigureItem {
  return {
    type: "polygon",
    attrs: {
      coordinates: [
        { x: startX, y: y0 },
        { x: endX, y: y0 },
        { x: endX, y: y1 },
        { x: startX, y: y1 },
      ],
    },
    styles: { style: "fill", color: fill },
  };
}

/**
 * Fib retracement (2 points): soft band fills between levels + tinted lines.
 * Replaces stock klinecharts fibonacciLine (lines-only).
 */
export function buildFibonacciLineFigures(opts: {
  coordinates: Coord[];
  points: FibPoint[];
  bounding: { width: number };
  precision?: number;
  bandAlpha?: number;
}): FigureItem[] {
  const { coordinates, points, bounding } = opts;
  const precision = opts.precision ?? 2;
  const bandAlpha = opts.bandAlpha ?? FIB_BAND_ALPHA;
  if (
    coordinates.length < 2 ||
    !Number.isFinite(points[0]?.value) ||
    !Number.isFinite(points[1]?.value)
  ) {
    return [];
  }

  const c0 = coordinates[0]!;
  const c1 = coordinates[1]!;
  const value0 = points[0]!.value as number;
  const value1 = points[1]!.value as number;
  const yDif = c0.y - c1.y;
  const valueDif = value0 - value1;
  const startX = 0;
  const endX = bounding.width;

  const levels = RETRACE_LEVELS.map((lv) => ({
    ...lv,
    y: c1.y + yDif * lv.ratio,
    value: value1 + valueDif * lv.ratio,
  }));

  const figs: FigureItem[] = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const a = levels[i]!;
    const b = levels[i + 1]!;
    figs.push(
      bandPolygon(startX, endX, a.y, b.y, hexToRgba(a.color, bandAlpha)),
    );
  }
  for (const lv of levels) {
    figs.push({
      type: "line",
      attrs: {
        coordinates: [
          { x: startX, y: lv.y },
          { x: endX, y: lv.y },
        ],
      },
      styles: { color: lv.color, size: 1 },
    });
    figs.push({
      type: "text",
      isCheckEvent: false,
      attrs: {
        x: startX,
        y: lv.y,
        text: formatLevel(lv.value, lv.ratio, precision),
        baseline: "bottom",
      },
      styles: fibLevelLabelStyles(lv.color),
    });
  }
  return figs;
}

/** Fib extension: A→B move, project from C. Needs 3 points. */
export function buildFibExtensionFigures(opts: {
  coordinates: Coord[];
  points: FibPoint[];
  bounding: { width: number };
  precision?: number;
  bandAlpha?: number;
}): FigureItem[] {
  const { coordinates, points, bounding } = opts;
  const precision = opts.precision ?? 2;
  const bandAlpha = opts.bandAlpha ?? FIB_BAND_ALPHA;
  // No A→B preview line while placing — only horizontals once all 3 points exist.
  if (
    coordinates.length < 3 ||
    !Number.isFinite(points[0]?.value) ||
    !Number.isFinite(points[1]?.value) ||
    !Number.isFinite(points[2]?.value)
  ) {
    return [];
  }

  const a = coordinates[0]!;
  const b = coordinates[1]!;
  const c = coordinates[2]!;
  const valueA = points[0]!.value as number;
  const valueB = points[1]!.value as number;
  const valueC = points[2]!.value as number;
  const yDif = b.y - a.y;
  const valueDif = valueB - valueA;
  // Levels only — no A→B / B→C trend connectors (those look like stray diagonals).
  const startX = Math.min(a.x, b.x, c.x);
  const endX = bounding.width;

  const levels = EXT_LEVELS.map((lv) => ({
    ...lv,
    y: c.y + yDif * lv.ratio,
    value: valueC + valueDif * lv.ratio,
  }));

  const figs: FigureItem[] = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const lo = levels[i]!;
    const hi = levels[i + 1]!;
    figs.push(
      bandPolygon(startX, endX, lo.y, hi.y, hexToRgba(lo.color, bandAlpha)),
    );
  }
  for (const lv of levels) {
    figs.push({
      type: "line",
      attrs: {
        coordinates: [
          { x: startX, y: lv.y },
          { x: endX, y: lv.y },
        ],
      },
      styles: { color: lv.color, size: 1 },
    });
    figs.push({
      type: "text",
      isCheckEvent: false,
      attrs: {
        x: startX,
        y: lv.y,
        text: formatLevel(lv.value, lv.ratio, precision),
        baseline: "bottom",
      },
      styles: fibLevelLabelStyles(lv.color),
    });
  }
  return figs;
}

/** Fib fan: rays from origin through fib levels at the second x. */
export function buildFibFanFigures(opts: {
  coordinates: Coord[];
  bounding: { width: number; height: number };
}): Array<{ type: string; attrs: unknown }> {
  const { coordinates, bounding } = opts;
  if (coordinates.length < 2) return [];
  const o = coordinates[0];
  const p = coordinates[1];
  const dx = p.x - o.x;
  const dy = p.y - o.y;
  if (dx === 0 && dy === 0) return [];

  const lines: LineAttrs[] = [];
  for (const ratio of FAN_RATIOS) {
    const target = { x: p.x, y: o.y + dy * ratio };
    const rdx = target.x - o.x;
    const rdy = target.y - o.y;
    if (rdx === 0 && rdy === 0) continue;
    // Extend ray past the second point toward chart edge.
    const scale = Math.max(
      2,
      Math.abs(bounding.width / (rdx || 1e-6)),
      Math.abs(bounding.height / (rdy || 1e-6)),
    );
    const end = {
      x: o.x + rdx * scale,
      y: o.y + rdy * scale,
    };
    lines.push({ coordinates: [o, end] });
  }

  return [{ type: "line", attrs: lines }];
}

/** Fib timezone: vertical lines at Fibonacci multiples of the first interval. */
export function buildFibTimezoneFigures(opts: {
  coordinates: Coord[];
  bounding: { height: number; width: number };
}): Array<{ type: string; attrs: unknown }> {
  const { coordinates, bounding } = opts;
  if (coordinates.length < 2) return [];
  const a = coordinates[0];
  const b = coordinates[1];
  const dx = b.x - a.x;
  if (dx === 0) return [];

  const lines: LineAttrs[] = [];
  for (const n of TIME_FIBS) {
    const x = a.x + dx * n;
    if (x < -20 || x > bounding.width + 20) continue;
    lines.push({
      coordinates: [
        { x, y: 0 },
        { x, y: bounding.height },
      ],
    });
  }
  return [{ type: "line", attrs: lines }];
}

type FigureCtx = {
  coordinates: Coord[];
  bounding: { width: number; height: number };
  overlay: { points: FibPoint[] };
  chart?: {
    getSymbol?: () => { pricePrecision?: number } | null;
  };
};

/**
 * Register fib overlays. Always re-register so HMR / figure fixes replace the
 * template (klinecharts overwrites by name). Includes fibonacciLine so soft
 * band fills replace the stock lines-only template.
 */
export function ensureFibOverlays(registerOverlay: RegisterOverlay) {
  registerOverlay({
    name: "fibonacciLine",
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (ctx: FigureCtx) =>
      buildFibonacciLineFigures({
        coordinates: ctx.coordinates,
        points: ctx.overlay.points,
        bounding: ctx.bounding,
        precision: ctx.chart?.getSymbol?.()?.pricePrecision ?? 2,
      }),
  });
  registered.add("fibonacciLine");

  registerOverlay({
    name: "fibExtension",
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (ctx: FigureCtx) =>
      buildFibExtensionFigures({
        coordinates: ctx.coordinates,
        points: ctx.overlay.points,
        bounding: ctx.bounding,
        precision: ctx.chart?.getSymbol?.()?.pricePrecision ?? 2,
      }),
  });
  registered.add("fibExtension");

  registerOverlay({
    name: "fibFan",
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (ctx: FigureCtx) =>
      buildFibFanFigures({
        coordinates: ctx.coordinates,
        bounding: ctx.bounding,
      }),
  });
  registered.add("fibFan");

  registerOverlay({
    name: "fibTimezone",
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (ctx: FigureCtx) =>
      buildFibTimezoneFigures({
        coordinates: ctx.coordinates,
        bounding: ctx.bounding,
      }),
  });
  registered.add("fibTimezone");
}
