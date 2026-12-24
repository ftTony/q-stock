"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import GridLayout, {
  type Layout,
  type LayoutItem,
} from "react-grid-layout/legacy";
import { useTranslations } from "next-intl";
import { DeskWidgetHost } from "@/components/desk/widgets/desk-widget-host";
import {
  DESK_GRID_COLS,
  DESK_ROW_HEIGHT,
} from "@/lib/desk/limits";
import type { DeskGridItem, DeskLayout } from "@/lib/desk/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import "@/components/desk/desk-styles.css";

type Props = {
  layout: DeskLayout;
  onOpenGallery: () => void;
  onOpenToolbox: () => void;
};

function toRgl(grid: DeskGridItem[]): LayoutItem[] {
  return grid.map((g) => ({
    i: g.i,
    x: g.x,
    y: g.y,
    w: g.w,
    h: g.h,
    minW: g.minW ?? 2,
    minH: g.minH ?? 4,
  }));
}

function fromRgl(next: Layout): DeskGridItem[] {
  return next.map((g) => ({
    i: g.i,
    x: g.x,
    y: g.y,
    w: g.w,
    h: g.h,
    minW: g.minW,
    minH: g.minH,
  }));
}

function layoutEqual(a: Layout, b: Layout): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (
      x.i !== y.i ||
      x.x !== y.x ||
      x.y !== y.y ||
      x.w !== y.w ||
      x.h !== y.h
    ) {
      return false;
    }
  }
  return true;
}

/** Measure the canvas rail — never trust WidthProvider (it can grow past the viewport). */
function useCanvasWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    apply();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", apply);
      return () => window.removeEventListener("resize", apply);
    }
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return width;
}

export function DeskCanvas({ layout, onOpenGallery, onOpenToolbox }: Props) {
  const t = useTranslations("desk");
  const setGrid = useDeskWorkspaceStore((s) => s.setGrid);
  const setLayoutBusy = useDeskWorkspaceStore((s) => s.setLayoutBusy);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const width = useCanvasWidth(shellRef);

  const rglLayout = useMemo(() => toRgl(layout.grid), [layout.grid]);
  const byId = useMemo(() => {
    const map = new Map(layout.widgets.map((w) => [w.id, w]));
    return map;
  }, [layout.widgets]);

  const onLayoutChange = useCallback(
    (next: Layout) => {
      if (layoutEqual(next, rglLayout)) return;
      setGrid(layout.id, fromRgl(next));
    },
    [layout.id, rglLayout, setGrid],
  );

  const markBusy = useCallback(
    (busy: boolean) => {
      setLayoutBusy(busy);
      if (!busy) setDraggingId(null);
    },
    [setLayoutBusy],
  );

  if (layout.widgets.length === 0) {
    return (
      <div className="desk-canvas relative flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col items-center justify-center gap-3 overflow-hidden p-6">
        <p className="text-[13px] text-[var(--muted)]">{t("emptyCanvas")}</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            className="qt-btn qt-btn-primary h-8 px-3 text-[12px]"
            onClick={onOpenGallery}
          >
            {t("fromTemplate")}
          </button>
          <button
            type="button"
            className="qt-btn qt-btn-ghost h-8 px-3 text-[12px]"
            onClick={onOpenToolbox}
          >
            {t("addComponent")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={shellRef}
      className="desk-canvas qt-scroll relative min-h-0 min-w-0 w-full max-w-full flex-1 overflow-x-hidden overflow-y-auto"
    >
      {width > 0 ? (
        <GridLayout
          className="layout min-h-full"
          width={width}
          layout={rglLayout}
          cols={DESK_GRID_COLS}
          rowHeight={DESK_ROW_HEIGHT}
          margin={[6, 6]}
          containerPadding={[8, 8]}
          draggableHandle=".desk-widget-drag"
          onLayoutChange={onLayoutChange}
          onDragStart={(_l: Layout, oldItem: LayoutItem | null) => {
            if (oldItem) setDraggingId(oldItem.i);
            markBusy(true);
          }}
          onDragStop={() => markBusy(false)}
          onResizeStart={(_l: Layout, oldItem: LayoutItem | null) => {
            if (oldItem) setDraggingId(oldItem.i);
            markBusy(true);
          }}
          onResizeStop={() => markBusy(false)}
        >
          {layout.widgets.map((w) => {
            const widget = byId.get(w.id);
            if (!widget) return <div key={w.id} />;
            return (
              <div key={w.id} className="h-full min-h-0 min-w-0 overflow-hidden">
                <DeskWidgetHost
                  widget={widget}
                  dragging={draggingId === w.id}
                />
              </div>
            );
          })}
        </GridLayout>
      ) : null}
    </div>
  );
}
