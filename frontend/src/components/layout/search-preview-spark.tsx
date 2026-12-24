"use client";

/** Full-bleed area+line spark — stretches to parent box. */
export function SearchPreviewSpark({
  closes,
  up,
}: {
  closes: number[];
  up: boolean;
}) {
  if (closes.length < 2) return null;

  const w = 320;
  const h = 160;
  const padX = 0;
  const padTop = 12;
  const padBottom = 4;
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const step = (w - padX * 2) / (closes.length - 1);

  const pts = closes.map((c, i) => {
    const x = padX + i * step;
    const y =
      padTop + (1 - (c - min) / span) * (h - padTop - padBottom);
    return [x, y] as const;
  });
  const line = pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const last = pts[pts.length - 1]!;
  const area = `${padX},${h} ${line} ${last[0].toFixed(2)},${h}`;
  const stroke = up ? "var(--up)" : "var(--down)";
  const fill = up
    ? "color-mix(in srgb, var(--up) 16%, transparent)"
    : "color-mix(in srgb, var(--down) 16%, transparent)";

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      className="block h-full w-full"
      aria-hidden
    >
      <polygon points={area} fill={fill} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth="1.35"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
