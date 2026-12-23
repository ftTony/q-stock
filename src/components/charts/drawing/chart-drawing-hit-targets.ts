/**
 * Fat hover/click pads for user drawings.
 * KLineCharts line hit-test uses a 2px deviation — without pads, cursor never
 * switches to pointer and drawings feel unselectable.
 *
 * Pads are near-invisible. For trend lines, pads follow the polyline only —
 * never the axis-aligned box (that stole hits from earlier drawings).
 */

export type HitCoord = { x?: number; y?: number };

/** Minimal figure shape shared with measure / position / avwap builders. */
export type HitFigure = {
  type: string;
  attrs: unknown;
  styles?: Record<string, unknown>;
  ignoreEvent?: boolean;
};

const HIT_R = 16;
const SAMPLE_STEP = 14;

function isFiniteCoord(c: HitCoord | undefined): c is { x: number; y: number } {
  return (
    typeof c?.x === "number" &&
    Number.isFinite(c.x) &&
    typeof c?.y === "number" &&
    Number.isFinite(c.y)
  );
}

function pushInvisiblePad<T extends HitFigure>(
  figs: T[],
  c: { x: number; y: number },
) {
  figs.push({
    type: "circle",
    attrs: { x: c.x, y: c.y, r: HIT_R },
    styles: { color: "rgba(41, 98, 255, 0.01)" },
  } as unknown as T);
}

function sampleSegment<T extends HitFigure>(
  figs: T[],
  a: { x: number; y: number },
  b: { x: number; y: number },
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) {
    pushInvisiblePad(figs, a);
    return;
  }
  const steps = Math.max(1, Math.ceil(dist / SAMPLE_STEP));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    pushInvisiblePad(figs, { x: a.x + dx * t, y: a.y + dy * t });
  }
}

/**
 * Pads along the polyline through control points (segment / ray / trend).
 * Do NOT use the AABB box — that covers empty chart area and blocks older drawings.
 */
export function appendDrawingHitPads<T extends HitFigure>(
  figs: T[],
  coordinates: HitCoord[] | undefined,
): T[] {
  const pts = (coordinates ?? []).filter(isFiniteCoord);
  if (pts.length === 0) return figs;
  for (const c of pts) pushInvisiblePad(figs, c);
  for (let i = 1; i < pts.length; i++) {
    sampleSegment(figs, pts[i - 1]!, pts[i]!);
  }
  return figs;
}

/**
 * Pads along the axis-aligned box edges (date/price range, measure, rect).
 * Only for filled/box tools — never for open polylines.
 */
export function appendBoxHitPads<T extends HitFigure>(
  figs: T[],
  coordinates: HitCoord[] | undefined,
): T[] {
  const pts = (coordinates ?? []).filter(isFiniteCoord);
  if (pts.length < 2) return appendDrawingHitPads(figs, coordinates);
  const a = pts[0]!;
  const b = pts[pts.length - 1]!;
  const corners = [
    { x: a.x, y: a.y },
    { x: b.x, y: a.y },
    { x: b.x, y: b.y },
    { x: a.x, y: b.y },
  ];
  for (let i = 0; i < corners.length; i++) {
    sampleSegment(figs, corners[i]!, corners[(i + 1) % corners.length]!);
  }
  return figs;
}

export function wrapCreatePointFiguresWithHitPads(
  prev: ((ctx: { coordinates?: HitCoord[] }) => unknown) | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- overlay instance `this`
  thisArg?: any,
): (ctx: { coordinates?: HitCoord[] }) => HitFigure[] {
  return (ctx) => {
    const raw =
      typeof prev === "function" ? prev.call(thisArg ?? null, ctx) : [];
    const figs = (
      Array.isArray(raw) ? [...raw] : raw ? [raw] : []
    ) as HitFigure[];
    return appendDrawingHitPads(figs, ctx.coordinates);
  };
}
