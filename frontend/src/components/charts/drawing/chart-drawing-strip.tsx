"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import {
  DRAWING_STRIP_GROUPS,
  SHAPE_FAMILY_SECTIONS,
  findStripGroupForTool,
  isLiveDrawingTool,
  shapeFamilySectionForTool,
  type DrawingStripGroupId,
} from "@/components/charts/drawing/chart-drawing-groups";
import { ChartDrawingModeToggles } from "@/components/charts/drawing/chart-drawing-mode-toggles";
import {
  GroupFlyout,
  ShapeFamilyFlyout,
} from "@/components/charts/drawing/chart-drawing-strip-flyout";
import {
  DrawingToolIcon,
  type DrawingTool,
} from "@/components/charts/drawing/chart-drawing-icons";

type Props = {
  drawingTool: DrawingTool;
  onStartDrawing: (tool: DrawingTool) => void;
  onClearDrawings: () => void;
  onAfterPointerOrClear?: () => void;
  magnet: boolean;
  continuous: boolean;
  onMagnetChange: (next: boolean) => void;
  onContinuousChange: (next: boolean) => void;
};

function toolBtnClass(active: boolean) {
  return `flex h-8 w-8 items-center justify-center rounded-none border ${
    active
      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
      : "border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--foreground)]"
  }`;
}

function useFlyoutPosition(
  open: boolean,
  getAnchor: () => HTMLElement | null,
) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const getAnchorRef = useRef(getAnchor);
  getAnchorRef.current = getAnchor;

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    function place(e?: Event) {
      // Ignore flyout's own scroll — capture listener was re-placing the menu
      // and fighting wheel scroll (scrollIntoView / setPos thrash).
      const t = e?.target;
      if (t instanceof Element && t.closest(".qt-portal-shell")) return;
      const r = getAnchorRef.current()?.getBoundingClientRect();
      if (!r) return;
      const next = { top: r.top, left: r.right + 6 };
      setPos((prev) =>
        prev && prev.top === next.top && prev.left === next.left ? prev : next,
      );
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return pos;
}

/** Left drawing strip: pointer, taxonomy groups, clear. */
export function ChartDrawingStrip({
  drawingTool,
  onStartDrawing,
  onClearDrawings,
  onAfterPointerOrClear,
  magnet,
  continuous,
  onMagnetChange,
  onContinuousChange,
}: Props) {
  const t = useTranslations("symbol");
  const [openGroup, setOpenGroup] = useState<DrawingStripGroupId | null>(null);
  const [mounted, setMounted] = useState(false);
  const btnRefs = useRef<
    Partial<Record<DrawingStripGroupId, HTMLButtonElement | null>>
  >({});
  const menuRef = useRef<HTMLDivElement>(null);
  const shapesOpen = openGroup === "shapes";
  const soloGroup =
    openGroup && openGroup !== "shapes"
      ? DRAWING_STRIP_GROUPS.find((g) => g.id === openGroup)
      : undefined;
  const pos = useFlyoutPosition(Boolean(openGroup), () =>
    openGroup ? (btnRefs.current[openGroup] ?? null) : null,
  );
  const toolGroup = findStripGroupForTool(drawingTool);
  const focusSectionId =
    shapeFamilySectionForTool(drawingTool)?.id ?? "brush";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!openGroup) return;
    function onDoc(e: MouseEvent) {
      const node = e.target as Node;
      const btn = btnRefs.current[openGroup!];
      if (btn?.contains(node) || menuRef.current?.contains(node)) return;
      setOpenGroup(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenGroup(null);
    }
    document.addEventListener("pointerdown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [openGroup]);

  function renderGroupButton(groupId: DrawingStripGroupId) {
    const group = DRAWING_STRIP_GROUPS.find((g) => g.id === groupId);
    if (!group) return null;
    const inGroup = toolGroup?.id === group.id;
    const open = openGroup === group.id;
    const icon =
      inGroup && isLiveDrawingTool(drawingTool) ? drawingTool : group.icon;
    return (
      <button
        key={group.id}
        ref={(el) => {
          btnRefs.current[group.id] = el;
        }}
        type="button"
        title={t(group.labelKey)}
        aria-label={t(group.labelKey)}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() =>
          setOpenGroup((cur) => (cur === group.id ? null : group.id))
        }
        className={`relative ${toolBtnClass(inGroup || open)}`}
      >
        <DrawingToolIcon tool={icon} />
        <span
          className="pointer-events-none absolute bottom-0.5 right-0.5 h-0 border-y-[3px] border-l-[4px] border-y-transparent border-l-[var(--muted)]"
          aria-hidden
        />
      </button>
    );
  }

  return (
    <div
      data-tour="tutorial-draw-strip"
      className="pointer-events-auto flex max-h-full w-10 flex-col items-center gap-0.5 overflow-y-auto rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]/95 py-1 qt-scroll sm:w-11"
    >
      <button
        type="button"
        data-tour="tutorial-draw-mode"
        title={t("drawPan")}
        aria-label={t("drawPan")}
        onClick={() => {
          onStartDrawing("none");
          setOpenGroup(null);
          onAfterPointerOrClear?.();
        }}
        className={toolBtnClass(drawingTool === "none")}
      >
        <DrawingToolIcon tool="none" />
      </button>

      <ChartDrawingModeToggles
        magnet={magnet}
        continuous={continuous}
        onMagnetChange={onMagnetChange}
        onContinuousChange={onContinuousChange}
      />

      {DRAWING_STRIP_GROUPS.map((g) => renderGroupButton(g.id))}

      <button
        type="button"
        data-tour="tutorial-draw-clear"
        title={t("drawClear")}
        aria-label={t("drawClear")}
        onClick={() => {
          onClearDrawings();
          setOpenGroup(null);
          onAfterPointerOrClear?.();
        }}
        className="flex h-8 w-8 items-center justify-center rounded-none border border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--foreground)]"
      >
        <DrawingToolIcon tool="clear" />
      </button>

      {mounted && shapesOpen && pos ? (
        <ShapeFamilyFlyout
          sections={SHAPE_FAMILY_SECTIONS}
          focusSectionId={focusSectionId}
          drawingTool={drawingTool}
          pos={pos}
          menuRef={menuRef}
          onClose={() => setOpenGroup(null)}
          onPick={(id) => {
            if (isLiveDrawingTool(id)) onStartDrawing(id);
          }}
        />
      ) : null}

      {mounted && soloGroup && pos ? (
        <GroupFlyout
          group={soloGroup}
          drawingTool={drawingTool}
          pos={pos}
          menuRef={menuRef}
          onClose={() => setOpenGroup(null)}
          onPick={(id) => {
            if (isLiveDrawingTool(id)) onStartDrawing(id);
          }}
        />
      ) : null}
    </div>
  );
}
