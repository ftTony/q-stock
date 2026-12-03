"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { DeskTabBar } from "@/components/desk/desk-tab-bar";
import { DeskCanvas } from "@/components/desk/desk-canvas";
import { DESK_LAYOUT_CAP } from "@/lib/desk/limits";
import { countCharts } from "@/lib/desk/parse-desk-state";
import { DESK_PRESET_META } from "@/lib/desk/presets";
import type { DeskPresetId, DeskWidgetType } from "@/lib/desk/types";
import {
  getActiveLayout,
  useDeskWorkspaceStore,
} from "@/stores/desk-workspace-store";
import "@/components/desk/desk-styles.css";
/* Watchlist / depth / funds panels reuse .aw-* layout from symbol workbench. */
import "@/components/symbol/styles/apple-workbench.css";

const DeskLayoutGallery = dynamic(
  () =>
    import("@/components/desk/desk-layout-gallery").then((m) => ({
      default: m.DeskLayoutGallery,
    })),
  { ssr: false },
);

const DeskComponentToolbox = dynamic(
  () =>
    import("@/components/desk/desk-component-toolbox").then((m) => ({
      default: m.DeskComponentToolbox,
    })),
  { ssr: false },
);

/** Desktop-only desk engine — never import from H5 entry. */
export function DeskPageDesktop() {
  const t = useTranslations("desk");
  const hydrate = useDeskWorkspaceStore((s) => s.hydrate);
  const ready = useDeskWorkspaceStore((s) => s.ready);
  const layouts = useDeskWorkspaceStore((s) => s.layouts);
  const activeLayoutId = useDeskWorkspaceStore((s) => s.activeLayoutId);
  const setActiveLayout = useDeskWorkspaceStore((s) => s.setActiveLayout);
  const createFromPreset = useDeskWorkspaceStore((s) => s.createFromPreset);
  const closeLayout = useDeskWorkspaceStore((s) => s.closeLayout);
  const renameLayout = useDeskWorkspaceStore((s) => s.renameLayout);
  const saveNow = useDeskWorkspaceStore((s) => s.saveNow);
  const addWidget = useDeskWorkspaceStore((s) => s.addWidget);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [toolboxOpen, setToolboxOpen] = useState(false);
  const [toolboxError, setToolboxError] = useState<string | null>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const active = useMemo(
    () => getActiveLayout({ layouts, activeLayoutId }),
    [layouts, activeLayoutId],
  );

  const atCap = layouts.length >= DESK_LAYOUT_CAP;

  const onPickPreset = useCallback(
    (presetId: DeskPresetId) => {
      const meta = DESK_PRESET_META.find((p) => p.id === presetId);
      const name = meta ? t(meta.nameKey) : t("newLayout");
      const ok = createFromPreset(presetId, name);
      if (ok) setGalleryOpen(false);
    },
    [createFromPreset, t],
  );

  const onPickWidget = useCallback(
    (type: DeskWidgetType) => {
      const result = addWidget(type);
      if (result.ok) {
        setToolboxError(null);
        setToolboxOpen(false);
        return;
      }
      if (result.reason === "chart-cap") setToolboxError(t("errChartCap"));
      else if (result.reason === "widget-cap") setToolboxError(t("errWidgetCap"));
      else if (result.reason === "no-layout") setToolboxError(t("errNoLayout"));
      else setToolboxError(t("errGeneric"));
    },
    [addWidget, t],
  );

  const openToolbox = useCallback(() => {
    if (!active) {
      setGalleryOpen(true);
      return;
    }
    setToolboxError(null);
    setToolboxOpen(true);
  }, [active]);

  if (!ready) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col overflow-hidden">
      <DeskTabBar
        layouts={layouts}
        activeLayoutId={activeLayoutId}
        onSelect={setActiveLayout}
        onClose={closeLayout}
        onRename={renameLayout}
        onSave={saveNow}
        onAdd={() => setGalleryOpen(true)}
        onOpenToolbox={openToolbox}
      />
      {active ? (
        <DeskCanvas
          layout={active}
          onOpenGallery={() => setGalleryOpen(true)}
          onOpenToolbox={openToolbox}
        />
      ) : (
        <div className="desk-canvas flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6">
          <p className="text-[13px] text-[var(--muted)]">{t("noLayouts")}</p>
          <button
            type="button"
            className="qt-btn qt-btn-primary h-8 px-3 text-[12px]"
            onClick={() => setGalleryOpen(true)}
          >
            {t("fromTemplate")}
          </button>
        </div>
      )}
      {galleryOpen ? (
        <DeskLayoutGallery
          open
          atCap={atCap}
          onClose={() => setGalleryOpen(false)}
          onPick={onPickPreset}
        />
      ) : null}
      {toolboxOpen ? (
        <DeskComponentToolbox
          open
          widgetCount={active?.widgets.length ?? 0}
          chartCount={active ? countCharts(active) : 0}
          onClose={() => setToolboxOpen(false)}
          onPick={onPickWidget}
          lastError={toolboxError}
        />
      ) : null}
    </div>
  );
}
