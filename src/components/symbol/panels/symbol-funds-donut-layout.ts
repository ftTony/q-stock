/**
 * Place donut % labels with per-side vertical collision avoidance.
 * Futu-style: short leaders; rebalance crowded left labels onto the right.
 */

export type DonutArcForLabel = {
  key: string;
  mid: number;
  pct: number;
  color: string;
};

export type DonutLabelPlacement = {
  key: string;
  pct: number;
  color: string;
  right: boolean;
  midOuterX: number;
  midOuterY: number;
  elbowX: number;
  elbowY: number;
  labelX: number;
  labelY: number;
};

export function polar(cx: number, cy: number, r: number, angle: number) {
  return {
    x: cx + r * Math.cos(angle),
    y: cy + r * Math.sin(angle),
  };
}

/** Spread sorted Y positions so neighbors keep ≥ minGap; then clamp to [minY, maxY]. */
export function spreadLabelYs(
  desiredYs: number[],
  minGap: number,
  minY: number,
  maxY: number,
): number[] {
  const n = desiredYs.length;
  if (n === 0) return [];
  const ys = [...desiredYs];

  for (let i = 1; i < n; i++) {
    if (ys[i]! < ys[i - 1]! + minGap) {
      ys[i] = ys[i - 1]! + minGap;
    }
  }

  if (ys[n - 1]! > maxY) {
    ys[n - 1] = maxY;
    for (let i = n - 2; i >= 0; i--) {
      if (ys[i]! > ys[i + 1]! - minGap) {
        ys[i] = ys[i + 1]! - minGap;
      }
    }
  }

  if (ys[0]! < minY) {
    ys[0] = minY;
    for (let i = 1; i < n; i++) {
      if (ys[i]! < ys[i - 1]! + minGap) {
        ys[i] = ys[i - 1]! + minGap;
      }
    }
  }

  return ys;
}

/**
 * When left has more labels than right, move the left slices closest to the
 * vertical midline onto the right until counts are balanced (left <= right).
 */
export function balanceLabelSides(mids: number[]): boolean[] {
  const right = mids.map((mid) => Math.cos(mid) >= 0);
  const leftCount = () => right.reduce((n, r) => n + (r ? 0 : 1), 0);
  const rightCount = () => right.reduce((n, r) => n + (r ? 1 : 0), 0);

  while (leftCount() > rightCount()) {
    let best = -1;
    let bestCos = -Infinity;
    for (let i = 0; i < mids.length; i++) {
      if (right[i]) continue;
      const c = Math.cos(mids[i]!);
      if (c > bestCos) {
        bestCos = c;
        best = i;
      }
    }
    if (best < 0) break;
    right[best] = true;
  }
  return right;
}

type LayoutOpts = {
  cx: number;
  cy: number;
  rOut: number;
  /** Radial stub length past outer ring (leader first bend). */
  stubPad?: number;
  /** Horizontal gap from outer ring to label text column. */
  labelGap?: number;
  minGap?: number;
  minY?: number;
  maxY?: number;
};

export function layoutDonutLabels(
  arcs: DonutArcForLabel[],
  opts: LayoutOpts,
): DonutLabelPlacement[] {
  const {
    cx,
    cy,
    rOut,
    stubPad = 10,
    labelGap = 18,
    minGap = 13,
    minY = 12,
    maxY = 212,
  } = opts;

  const sides = balanceLabelSides(arcs.map((a) => a.mid));

  const raw = arcs.map((a, i) => {
    const midOuter = polar(cx, cy, rOut + 3, a.mid);
    const stub = polar(cx, cy, rOut + stubPad, a.mid);
    const isRight = sides[i]!;
    const labelX = isRight ? cx + rOut + labelGap : cx - rOut - labelGap;
    return {
      key: a.key,
      pct: a.pct,
      color: a.color,
      right: isRight,
      midOuterX: midOuter.x,
      midOuterY: midOuter.y,
      elbowX: stub.x,
      elbowY: stub.y,
      labelX,
      labelY: stub.y,
      mid: a.mid,
    };
  });

  for (const isRight of [true, false] as const) {
    const side = raw
      .filter((r) => r.right === isRight)
      .sort((a, b) => a.labelY - b.labelY);
    if (side.length < 2) continue;
    const nextYs = spreadLabelYs(
      side.map((s) => s.labelY),
      minGap,
      minY,
      maxY,
    );
    side.forEach((s, idx) => {
      const y = nextYs[idx]!;
      s.labelY = y;
      s.elbowY = y;
      const stubX = polar(cx, cy, rOut + stubPad, s.mid).x;
      s.elbowX = isRight
        ? Math.min(stubX, s.labelX - 4)
        : Math.max(stubX, s.labelX + 4);
    });
  }

  return raw.map(({ mid: _mid, ...rest }) => rest);
}
