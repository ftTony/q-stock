"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState, type RefObject } from "react";
import type { LiveDrawingToolId } from "@/components/charts/drawing/chart-drawing-live";
import { shouldContinueAfterDrawEnd } from "@/components/charts/drawing/chart-drawing-interaction";
import type {
  AnnotationEditSession,
  DrawingChromeHandlers,
  DrawingSelection,
  DrawingStylePatch,
  UserDrawingChart,
} from "@/components/charts/drawing/chart-user-drawing";
import {
  prefetchChartAnnotationTextEditor,
  prefetchChartDrawingChrome,
  prefetchChartDrawingStyleBar,
} from "@/components/symbol/chart/symbol-chart-ui-prefetch";

type ElRef = RefObject<HTMLElement | null>;

const ChartDrawingStyleBar = dynamic(
  () =>
    prefetchChartDrawingStyleBar().then((m) => ({
      default: m.ChartDrawingStyleBar,
    })),
  { ssr: false },
);

const ChartAnnotationTextEditor = dynamic(
  () =>
    prefetchChartAnnotationTextEditor().then((m) => ({
      default: m.ChartAnnotationTextEditor,
    })),
  { ssr: false },
);

async function drawingApi() {
  return import("@/components/charts/drawing/chart-user-drawing");
}

export type DrawingChromeModeOptions = {
  /** Current magnet preference (read at create time). */
  getMagnet: () => boolean;
  /** Continuous-draw preference. */
  getContinuous: () => boolean;
  /** Active strip tool — must still match for continue restart. */
  getActiveTool: () => string;
  /** Strip still visible (settings gate). */
  getDrawingToolsOpen: () => boolean;
  /** Re-enter drawing for the same tool (overlay ensure + create). */
  onContinueTool: (tool: LiveDrawingToolId) => void;
};

/** Selection style bar + annotation text editor for user drawings. */
export function useChartDrawingChrome(
  chartRef: RefObject<UserDrawingChart | null | undefined>,
  containerRef: ElRef,
  modeOptions?: DrawingChromeModeOptions,
) {
  const [selection, setSelection] = useState<DrawingSelection | null>(null);
  const [annotate, setAnnotate] = useState<AnnotationEditSession | null>(null);
  const modeRef = useRef(modeOptions);
  modeRef.current = modeOptions;

  const handlersRef = useRef<DrawingChromeHandlers>({
    onSelect: () => {},
    onAnnotateEdit: () => {},
  });
  handlersRef.current = {
    onSelect: (sel) => {
      setSelection(sel);
      if (!sel) {
        // Deselect (e.g. chart click) ends text edit; style-bar clicks must not
        // deselect — they preventDefault on pointerdown.
        setAnnotate(null);
        return;
      }
      // Keep editor open while dragging / re-selecting the same annotation.
      setAnnotate((cur) => {
        if (!cur) return cur;
        if (cur.id !== sel.id) return null;
        return {
          ...cur,
          top: sel.top - 40,
          left: sel.left,
        };
      });
    },
    onAnnotateEdit: (edit) => setAnnotate(edit),
  };

  const startUserDrawing = useCallback(
    (tool: LiveDrawingToolId) => {
      const chart = chartRef.current;
      if (!chart) return;
      void prefetchChartDrawingChrome();
      void drawingApi().then(({ createUserDrawingOverlay }) => {
        if (chartRef.current !== chart) return;
        const modes = modeRef.current;
        createUserDrawingOverlay(
          chart,
          tool,
          containerRef.current,
          {
            onSelect: (sel) => handlersRef.current.onSelect(sel),
            onAnnotateEdit: (edit) => handlersRef.current.onAnnotateEdit(edit),
          },
          {
            magnet: Boolean(modes?.getMagnet()),
            onReadyForContinue: (finished) => {
              const m = modeRef.current;
              if (!m?.getDrawingToolsOpen()) return;
              if (!m.getContinuous()) return;
              if (m.getActiveTool() !== finished) return;
              if (!shouldContinueAfterDrawEnd(finished, true)) return;
              queueMicrotask(() => {
                const latest = modeRef.current;
                if (!latest?.getDrawingToolsOpen()) return;
                if (!latest.getContinuous()) return;
                if (latest.getActiveTool() !== finished) return;
                latest.onContinueTool(finished);
              });
            },
          },
        );
      });
    },
    [chartRef, containerRef],
  );

  const clearChrome = useCallback(() => {
    setSelection(null);
    setAnnotate(null);
  }, []);

  const onStyleChange = useCallback(
    (patch: DrawingStylePatch) => {
      const chart = chartRef.current;
      const cur = selection;
      if (!chart || !cur) return;
      void drawingApi().then(({ applyDrawingStyles }) => {
        if (chartRef.current !== chart) return;
        setSelection(applyDrawingStyles(chart, cur, patch));
        // Text tools: keep typing after color / size chips.
        window.requestAnimationFrame(() => {
          document
            .querySelector<HTMLInputElement>(
              "[data-annotation-text-editor] input",
            )
            ?.focus();
        });
      });
    },
    [chartRef, selection],
  );

  const onDelete = useCallback(() => {
    const chart = chartRef.current;
    const id = selection?.id;
    if (!chart || !id) return;
    void drawingApi().then(({ removeUserDrawing }) => {
      if (chartRef.current !== chart) return;
      removeUserDrawing(chart, id);
      clearChrome();
    });
  }, [chartRef, selection, clearChrome]);

  const onAnnotateCommit = useCallback(
    (text: string) => {
      const chart = chartRef.current;
      const id = annotate?.id;
      if (!chart || !id) {
        setAnnotate(null);
        return;
      }
      void drawingApi().then(({ applyAnnotationText }) => {
        if (chartRef.current !== chart) return;
        applyAnnotationText(chart, id, text);
        setAnnotate(null);
      });
    },
    [chartRef, annotate],
  );

  const onEditText = useCallback(() => {
    const chart = chartRef.current;
    const cur = selection;
    if (!chart || !cur || cur.kind !== "text") return;
    void drawingApi().then(({ openAnnotationEditor }) => {
      if (chartRef.current !== chart) return;
      const edit = openAnnotationEditor(chart, cur.id, containerRef.current);
      if (edit) setAnnotate(edit);
    });
  }, [chartRef, containerRef, selection]);

  const chrome = (
    <>
      {selection ? (
        <ChartDrawingStyleBar
          selection={selection}
          onChange={onStyleChange}
          onDelete={onDelete}
          onEditText={
            selection.kind === "text" ? onEditText : undefined
          }
        />
      ) : null}
      {annotate ? (
        <ChartAnnotationTextEditor
          session={annotate}
          onCommit={onAnnotateCommit}
          onCancel={() => setAnnotate(null)}
        />
      ) : null}
    </>
  );

  return { startUserDrawing, clearChrome, chrome };
}
