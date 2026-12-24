"use client";

import { useEffect, useRef, useState } from "react";
import {
  resolveChartRegion,
  type ChartRegion,
  type RegionBar,
} from "@/components/charts/chart-region-select";

type ChartLike = {
  convertFromPixel: (
    coordinates: Array<{ x: number; y?: number }>,
  ) =>
    | Array<{ dataIndex?: number; timestamp?: number }>
    | { dataIndex?: number; timestamp?: number }
    | null
    | undefined;
};

type Props = {
  active: boolean;
  chart: ChartLike | null;
  bars: RegionBar[];
  onConfirm: (region: ChartRegion) => void;
  onCancel: () => void;
  hint?: string;
  cancelLabel?: string;
};

function dataIndexAtX(chart: ChartLike, localX: number): number | null {
  try {
    const raw = chart.convertFromPixel([{ x: localX }]);
    const point = Array.isArray(raw) ? raw[0] : raw;
    const idx = point?.dataIndex;
    return typeof idx === "number" && Number.isFinite(idx) ? idx : null;
  } catch {
    return null;
  }
}

/** Full-plot drag layer for Ask chart-region select. */
export function ChartRegionSelectLayer({
  active,
  chart,
  bars,
  onConfirm,
  onCancel,
  hint,
  cancelLabel = "Cancel",
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);

  useEffect(() => {
    if (!active) setDrag(null);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onCancel]);

  if (!active) return null;

  const left = drag ? Math.min(drag.x0, drag.x1) : 0;
  const top = drag ? Math.min(drag.y0, drag.y1) : 0;
  const width = drag ? Math.abs(drag.x1 - drag.x0) : 0;
  const height = drag ? Math.abs(drag.y1 - drag.y0) : 0;

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 z-30 cursor-crosshair"
      role="presentation"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const el = rootRef.current;
        if (!el) return;
        el.setPointerCapture(e.pointerId);
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        setDrag({ x0: x, y0: y, x1: x, y1: y });
      }}
      onPointerMove={(e) => {
        if (!drag) return;
        const el = rootRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        setDrag({
          ...drag,
          x1: e.clientX - r.left,
          y1: e.clientY - r.top,
        });
      }}
      onPointerUp={(e) => {
        const el = rootRef.current;
        if (el?.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
        if (!drag || !chart) {
          setDrag(null);
          return;
        }
        const i0 = dataIndexAtX(chart, Math.min(drag.x0, drag.x1));
        const i1 = dataIndexAtX(chart, Math.max(drag.x0, drag.x1));
        setDrag(null);
        if (i0 == null || i1 == null) return;
        const a = bars[Math.max(0, Math.min(i0, bars.length - 1))];
        const b = bars[Math.max(0, Math.min(i1, bars.length - 1))];
        if (!a || !b) return;
        const region = resolveChartRegion({
          bars,
          fromMs: a.time * 1000,
          toMs: b.time * 1000,
        });
        if (region) onConfirm(region);
      }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center gap-2">
        <span className="rounded-sm bg-[rgba(12,18,28,0.88)] px-2 py-1 text-[11px] text-[#f1f5f9]">
          {hint ?? "Drag to select a chart region"}
        </span>
        <button
          type="button"
          className="pointer-events-auto rounded-sm border border-[var(--border)] bg-[var(--panel)] px-2 py-1 text-[11px] text-[var(--foreground)]"
          onClick={(ev) => {
            ev.stopPropagation();
            onCancel();
          }}
        >
          {cancelLabel}
        </button>
      </div>
      {drag ? (
        <div
          className="pointer-events-none absolute border border-[#2962FF] bg-[rgba(41,98,255,0.12)]"
          style={{ left, top, width, height }}
        />
      ) : null}
    </div>
  );
}
