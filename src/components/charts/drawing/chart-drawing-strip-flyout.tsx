"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type {
  DrawingCatalogTool,
  DrawingStripGroup,
} from "@/components/charts/drawing/chart-drawing-groups";
import {
  DrawingToolIcon,
  type DrawingTool,
} from "@/components/charts/drawing/chart-drawing-icons";

type ShapeFamilySection = {
  id: string;
  labelKey: string;
  tools: readonly DrawingCatalogTool[];
};

type FlyoutShellProps = {
  pos: { top: number; left: number };
  menuRef: RefObject<HTMLDivElement | null>;
  ariaLabel: string;
  children: React.ReactNode;
};

function FlyoutShell({ pos, menuRef, ariaLabel, children }: FlyoutShellProps) {
  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="qt-portal-shell fixed z-[90] flex max-h-[min(70vh,28rem)] w-52 flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-lg"
      style={{ top: pos.top, left: pos.left }}
    >
      {children}
    </div>,
    document.body,
  );
}

function ToolRows({
  tools,
  drawingTool,
  onPick,
  onClose,
}: {
  tools: DrawingStripGroup["tools"];
  drawingTool: DrawingTool;
  onPick: (toolId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("symbol");
  return (
    <>
      {tools.map((tool) => {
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
    </>
  );
}

/** Single-group flyout (trend / fib / annotate / measure). */
export function GroupFlyout({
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

  return (
    <FlyoutShell pos={pos} menuRef={menuRef} ariaLabel={t(group.labelKey)}>
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--aw-hairline,var(--border))] px-2.5 py-1.5">
        <span className="text-[11px] font-medium text-[var(--foreground)]">
          {t(group.labelKey)}
        </span>
        <span className="text-[10px] text-[var(--muted)]">
          {t("drawToolCount", { count: group.tools.length })}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1 qt-scroll">
        <ToolRows
          tools={group.tools}
          drawingTool={drawingTool}
          onPick={onPick}
          onClose={onClose}
        />
      </div>
      <div className="shrink-0 border-t border-[var(--aw-hairline,var(--border))] px-2.5 py-1 text-[10px] text-[var(--muted)]">
        {t("drawToolLiveHint", { live: liveCount, total: group.tools.length })}
      </div>
    </FlyoutShell>
  );
}

/**
 * Brush + arrow + shape: one panel, three section headers.
 * `focusSectionId` scrolls that section into view once when opened.
 */
export function ShapeFamilyFlyout({
  sections,
  focusSectionId,
  drawingTool,
  pos,
  menuRef,
  onPick,
  onClose,
}: {
  sections: readonly ShapeFamilySection[];
  focusSectionId: string;
  drawingTool: DrawingTool;
  pos: { top: number; left: number };
  menuRef: RefObject<HTMLDivElement | null>;
  onPick: (toolId: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("symbol");
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const total = sections.reduce((n, s) => n + s.tools.length, 0);
  const live = sections.reduce(
    (n, s) => n + s.tools.filter((x) => !x.comingSoon).length,
    0,
  );

  // Once on open — never from render/ref (that fought wheel scroll).
  useEffect(() => {
    const el = sectionRefs.current[focusSectionId];
    el?.scrollIntoView({ block: "nearest" });
  }, [focusSectionId]);

  return (
    <FlyoutShell pos={pos} menuRef={menuRef} ariaLabel={t("drawShapeFamily")}>
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--aw-hairline,var(--border))] px-2.5 py-1.5">
        <span className="text-[11px] font-medium text-[var(--foreground)]">
          {t("drawShapeFamily")}
        </span>
        <span className="text-[10px] text-[var(--muted)]">
          {t("drawToolCount", { count: total })}
        </span>
      </div>
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1 qt-scroll"
      >
        {sections.map((section) => (
          <div
            key={section.id}
            id={`draw-section-${section.id}`}
            ref={(el) => {
              sectionRefs.current[section.id] = el;
            }}
          >
            <div
              className={`flex items-center justify-between px-2.5 py-1 ${
                section.id === focusSectionId ? "bg-[var(--surface-2)]" : ""
              }`}
            >
              <span className="text-[10px] font-medium text-[var(--muted)]">
                {t(section.labelKey)}
              </span>
              <span className="text-[10px] text-[var(--muted)]">
                {t("drawToolCount", { count: section.tools.length })}
              </span>
            </div>
            <ToolRows
              tools={section.tools}
              drawingTool={drawingTool}
              onPick={onPick}
              onClose={onClose}
            />
          </div>
        ))}
      </div>
      <div className="shrink-0 border-t border-[var(--aw-hairline,var(--border))] px-2.5 py-1 text-[10px] text-[var(--muted)]">
        {t("drawToolLiveHint", { live, total })}
      </div>
    </FlyoutShell>
  );
}
