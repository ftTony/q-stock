/**
 * Custom Fibonacci overlays beyond built-in fibonacciLine (retracement).
 * Names match LiveDrawingToolId: fibExtension / fibFan / fibTimezone.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => unknown;

const registered = new Set<string>();

export type Coord = { x: number; y: number };
export type FibPoint = { value?: number };

const EXT_RATIOS = [0, 0.382, 0.5, 0.618, 1, 1.272, 1.618, 2.618] as const;
const FAN_RATIOS = [0.236, 0.382, 0.5, 0.618, 0.786, 1] as const;
const TIME_FIBS = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89] as const;

type LineAttrs = { coordinates: Coord[] };
type TextAttrs = {
  x: number;
  y: number;
  text: string;
  baseline?: string;
};

function formatLevel(
  value: number,
  ratio: number,
  precision: number,
): string {
  const p = Math.max(0, Math.min(8, precision));
  return `${value.toFixed(p)} (${(ratio * 100).toFixed(1)}%)`;
}

/** Fib extension: A→B move, project from C. Needs 3 points. */
export function buildFibExtensionFigures(opts: {
  coordinates: Coord[];
  points: FibPoint[];
  bounding: { width: number };
  precision?: number;
}): Array<{ type: string; attrs: unknown; isCheckEvent?: boolean }> {
  const { coordinates, points, bounding } = opts;
  const precision = opts.precision ?? 2;
  // No A→B preview line while placing — only horizontals once all 3 points exist.
  if (
    coordinates.length < 3 ||
    !Number.isFinite(points[0]?.value) ||
    !Number.isFinite(points[1]?.value) ||
    !Number.isFinite(points[2]?.value)
  ) {
    return [];
  }

  const a = coordinates[0];
  const b = coordinates[1];
  const c = coordinates[2];
  const valueA = points[0].value as number;
  const valueB = points[1].value as number;
  const valueC = points[2].value as number;
  const yDif = b.y - a.y;
  const valueDif = valueB - valueA;
  // Levels only — no A→B / B→C trend connectors (those look like stray diagonals).
  const startX = Math.min(a.x, b.x, c.x);
  const endX = bounding.width;

  const lines: LineAttrs[] = [];
  const texts: TextAttrs[] = [];

  for (const ratio of EXT_RATIOS) {
    const y = c.y + yDif * ratio;
    const value = valueC + valueDif * ratio;
    lines.push({
      coordinates: [
        { x: startX, y },
        { x: endX, y },
      ],
    });
    texts.push({
      x: startX,
      y,
      text: formatLevel(value, ratio, precision),
      baseline: "bottom",
    });
  }

  return [
    { type: "line", attrs: lines },
    { type: "text", isCheckEvent: false, attrs: texts },
  ];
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
 * template (klinecharts overwrites by name).
 */
export function ensureFibOverlays(registerOverlay: RegisterOverlay) {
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
