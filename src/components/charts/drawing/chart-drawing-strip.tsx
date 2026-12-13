"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import {
  DRAWING_STRIP_GROUPS,
  findStripGroupForTool,
  isLiveDrawingTool,
  type DrawingStripGroup,
  type DrawingStripGroupId,
} from "@/components/charts/drawing/chart-drawing-groups";
import { ChartDrawingModeToggles } from "@/components/charts/drawing/chart-drawing-mode-toggles";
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
    function place() {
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

function GroupFlyout({
  group,
  drawingTool,
  pos,
  menuRef,
  onPick,
  onClose,
}: {
  group: DrawingStripGroup;
  drawingTool: DrawingTool;
  pos: { top: number; left: number };
  menuRef: RefObject<HTMLDivElement | null>;
  onPick: (toolId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("symbol");
  const liveCount = group.tools.filter((x) => !x.comingSoon).length;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={t(group.labelKey)}
      className="qt-portal-shell fixed z-[90] flex max-h-[min(70vh,26rem)] w-52 flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-lg"
      style={{ top: pos.top, left: pos.left }}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--aw-hairline,var(--border))] px-2.5 py-1.5">
        <span className="text-[11px] font-medium text-[var(--foreground)]">
          {t(group.labelKey)}
        </span>
        <span className="text-[10px] text-[var(--muted)]">
          {t("drawToolCount", { count: group.tools.length })}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1 qt-scroll">
        {group.tools.map((tool) => {
          const active = !tool.comingSoon && drawingTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              role="menuitem"
              disabled={Boolean(tool.comingSoon)}
              aria-label={t(tool.labelKey)}
              onClick={() => {
                if (tool.comingSoon) return;
                onPick(tool.id);
                onClose();
              }}
              className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] disabled:cursor-default disabled:opacity-55 ${
                active
                  ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                  : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
              }`}
            >
              <DrawingToolIcon
                tool={tool.icon}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span className="min-w-0 flex-1 truncate">{t(tool.labelKey)}</span>
              {tool.comingSoon ? (
                <span className="shrink-0 text-[10px] text-[var(--muted)]">
                  {t("drawToolComingSoon")}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="shrink-0 border-t border-[var(--aw-hairline,var(--border))] px-2.5 py-1 text-[10px] text-[var(--muted)]">
        {t("drawToolLiveHint", { live: liveCount, total: group.tools.length })}
      </div>
    </div>,
    document.body,
  );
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
  const btnRefs = useRef<Partial<Record<DrawingStripGroupId, HTMLButtonElement | null>>>(
    {},
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const activeGroup = openGroup
    ? DRAWING_STRIP_GROUPS.find((g) => g.id === openGroup)
    : undefined;
  const pos = useFlyoutPosition(Boolean(activeGroup), () =>
    openGroup ? (btnRefs.current[openGroup] ?? null) : null,
  );
  const toolGroup = findStripGroupForTool(drawingTool);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!openGroup) return;
    function onDoc(e: MouseEvent) {
      const node = e.target as Node;
      const btn = openGroup ? btnRefs.current[openGroup] : null;
      if (btn?.contains(node) || menuRef.current?.contains(node)) return;
      setOpenGroup(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenGroup(null);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [openGroup]);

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

      {DRAWING_STRIP_GROUPS.map((group) => {
        const inGroup = toolGroup?.id === group.id;
        const open = openGroup === group.id;
        const icon =
          inGroup && isLiveDrawingTool(drawingTool)
            ? drawingTool
            : group.icon;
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
      })}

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

      {mounted && activeGroup && pos ? (
        <GroupFlyout
          group={activeGroup}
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
