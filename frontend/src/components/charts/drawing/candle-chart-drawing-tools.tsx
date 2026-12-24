"use client";

/**
 * Drawing strip host — separate chunk so default (tools off) chart load
 * does not pull strip / icon / groups catalogs.
 */

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChartDrawingStrip } from "@/components/charts/drawing/chart-drawing-strip";
import {
  DrawingToolIcon,
  type DrawingTool,
} from "@/components/charts/drawing/chart-drawing-icons";

type Props = {
  drawingTool: DrawingTool;
  onStartDrawing: (tool: DrawingTool) => void;
  onClearDrawings: () => void;
  magnet: boolean;
  continuous: boolean;
  onMagnetChange: (next: boolean) => void;
  onContinuousChange: (next: boolean) => void;
};

/** Left drawing strip + H5 tools toggle. */
export function CandleChartDrawingTools({
  drawingTool,
  onStartDrawing,
  onClearDrawings,
  magnet,
  continuous,
  onMagnetChange,
  onContinuousChange,
}: Props) {
  const t = useTranslations("symbol");
  const [mounted, setMounted] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (drawingTool !== "none") setMobileToolsOpen(true);
  }, [drawingTool]);

  return (
    <div className="pointer-events-none absolute bottom-10 left-0 top-0 z-10 flex flex-col items-start gap-1 p-1.5 sm:p-2">
      {mounted ? (
        <button
          type="button"
          title={t("drawing")}
          aria-label={t("drawing")}
          onClick={() => setMobileToolsOpen((o) => !o)}
          className={`pointer-events-auto flex h-8 w-8 items-center justify-center rounded-none border md:hidden ${
            mobileToolsOpen || drawingTool !== "none"
              ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
              : "border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]/95 text-[var(--muted)]"
          }`}
        >
          <DrawingToolIcon tool="segment" />
        </button>
      ) : null}
      <div className={`${mobileToolsOpen ? "flex" : "hidden"} md:flex`}>
        <ChartDrawingStrip
          drawingTool={drawingTool}
          onStartDrawing={onStartDrawing}
          onClearDrawings={onClearDrawings}
          onAfterPointerOrClear={() => setMobileToolsOpen(false)}
          magnet={magnet}
          continuous={continuous}
          onMagnetChange={onMagnetChange}
          onContinuousChange={onContinuousChange}
        />
      </div>
    </div>
  );
}
