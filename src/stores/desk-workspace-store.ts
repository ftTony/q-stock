"use client";

import { create } from "zustand";
import type { AssetType, CandleResolution } from "@/lib/types";
import { deskId } from "@/lib/desk/id";
import {
  DESK_CHART_WIDGET_CAP,
  DESK_LAYOUT_CAP,
  DESK_STORAGE_KEY,
  DESK_WIDGET_CAP,
} from "@/lib/desk/limits";
import {
  countCharts,
  emptyDeskState,
  parseDeskState,
} from "@/lib/desk/parse-desk-state";
import {
  createDeskPreset,
  defaultWidgetSize,
  nextGridSlot,
} from "@/lib/desk/presets";
import type {
  DeskAddWidgetResult,
  DeskGridItem,
  DeskLayout,
  DeskPersistedState,
  DeskPresetId,
  DeskWidget,
  DeskWidgetType,
} from "@/lib/desk/types";

type DeskWorkspaceState = DeskPersistedState & {
  ready: boolean;
  layoutBusy: boolean;
  hydrate: () => void;
  setActiveLayout: (id: string) => void;
  createFromPreset: (presetId: DeskPresetId, name: string) => boolean;
  closeLayout: (id: string) => void;
  renameLayout: (id: string, name: string) => void;
  /** Re-write current layouts to localStorage (explicit Save). */
  saveNow: () => boolean;
  setGrid: (layoutId: string, grid: DeskGridItem[]) => void;
  setLayoutBusy: (busy: boolean) => void;
  addWidget: (
    type: DeskWidgetType,
    opts?: {
      symbol?: string;
      assetType?: AssetType;
      resolution?: CandleResolution;
    },
  ) => DeskAddWidgetResult;
  removeWidget: (widgetId: string) => void;
  updateWidget: (
    widgetId: string,
    patch: Partial<
      Pick<DeskWidget, "symbol" | "assetType" | "resolution">
    >,
  ) => void;
};

function persist(state: DeskPersistedState): void {
  try {
    const payload: DeskPersistedState = {
      v: 1,
      layouts: state.layouts,
      activeLayoutId: state.activeLayoutId,
    };
    window.localStorage.setItem(DESK_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // private mode / quota
  }
}

function readStorage(): DeskPersistedState {
  if (typeof window === "undefined") return emptyDeskState();
  try {
    const raw = window.localStorage.getItem(DESK_STORAGE_KEY);
    if (!raw) return emptyDeskState();
    return parseDeskState(JSON.parse(raw) as unknown);
  } catch {
    return emptyDeskState();
  }
}

function withPersist(
  get: () => DeskWorkspaceState,
  set: (
    partial:
      | Partial<DeskWorkspaceState>
      | ((s: DeskWorkspaceState) => Partial<DeskWorkspaceState>),
  ) => void,
  updater: (s: DeskWorkspaceState) => Partial<DeskWorkspaceState>,
): void {
  set((s) => {
    const patch = updater(s);
    const next: DeskPersistedState = {
      v: 1,
      layouts: patch.layouts ?? s.layouts,
      activeLayoutId:
        patch.activeLayoutId !== undefined
          ? patch.activeLayoutId
          : s.activeLayoutId,
    };
    persist(next);
    return patch;
  });
  void get;
}

export const useDeskWorkspaceStore = create<DeskWorkspaceState>((set, get) => ({
  ...emptyDeskState(),
  ready: false,
  layoutBusy: false,

  hydrate: () => {
    if (get().ready) return;
    const stored = readStorage();
    set({ ...stored, ready: true });
  },

  setActiveLayout: (id) => {
    withPersist(get, set, (s) => {
      if (!s.layouts.some((l) => l.id === id)) return {};
      return { activeLayoutId: id };
    });
  },

  createFromPreset: (presetId, name) => {
    const s = get();
    if (s.layouts.length >= DESK_LAYOUT_CAP) return false;
    const layout = createDeskPreset(presetId, name.trim().slice(0, 48) || "Layout");
    withPersist(get, set, (state) => ({
      layouts: [...state.layouts, layout],
      activeLayoutId: layout.id,
    }));
    return true;
  },

  closeLayout: (id) => {
    withPersist(get, set, (s) => {
      const layouts = s.layouts.filter((l) => l.id !== id);
      let activeLayoutId = s.activeLayoutId;
      if (activeLayoutId === id) {
        activeLayoutId = layouts[layouts.length - 1]?.id ?? null;
      }
      return { layouts, activeLayoutId };
    });
  },

  renameLayout: (id, name) => {
    const nextName = name.trim().slice(0, 48);
    if (!nextName) return;
    withPersist(get, set, (s) => ({
      layouts: s.layouts.map((l) =>
        l.id === id ? { ...l, name: nextName } : l,
      ),
    }));
  },

  saveNow: () => {
    const s = get();
    try {
      persist({
        v: 1,
        layouts: s.layouts,
        activeLayoutId: s.activeLayoutId,
      });
      return true;
    } catch {
      return false;
    }
  },

  setGrid: (layoutId, grid) => {
    withPersist(get, set, (s) => ({
      layouts: s.layouts.map((l) =>
        l.id === layoutId ? { ...l, grid } : l,
      ),
    }));
  },

  setLayoutBusy: (busy) => set({ layoutBusy: busy }),

  addWidget: (type, opts) => {
    const s = get();
    const layout = s.layouts.find((l) => l.id === s.activeLayoutId);
    if (!layout) return { ok: false, reason: "no-layout" };
    if (layout.widgets.length >= DESK_WIDGET_CAP) {
      return { ok: false, reason: "widget-cap" };
    }
    if (type === "chart" && countCharts(layout) >= DESK_CHART_WIDGET_CAP) {
      return { ok: false, reason: "chart-cap" };
    }
    const id = deskId("w");
    const size = defaultWidgetSize(type);
    const gridItem = nextGridSlot(layout.grid, size, id);
    const defaultSymbol =
      opts?.symbol ??
      (type === "constituents"
        ? "SPX"
        : type === "watchlist" ||
            type === "screener" ||
            type === "clock" ||
            type === "quote-list" ||
            type === "market-movers" ||
            type === "market-breadth" ||
            type === "heatmap" ||
            type === "market-indices" ||
            type === "hot-sectors" ||
            type === "sector-list" ||
            type === "positions" ||
            type === "account" ||
            type === "asset-analysis" ||
            type === "orders-today" ||
            type === "orders-history" ||
            type === "fills-today"
          ? undefined
          : "AAPL");
    const widget: DeskWidget = {
      id,
      type,
      symbol: defaultSymbol,
      assetType: opts?.assetType ?? "stock",
      resolution: opts?.resolution ?? (type === "chart" ? "D" : undefined),
    };
    withPersist(get, set, (state) => ({
      layouts: state.layouts.map((l) => {
        if (l.id !== layout.id) return l;
        return {
          ...l,
          widgets: [...l.widgets, widget],
          grid: [...l.grid, gridItem],
        };
      }),
    }));
    return { ok: true, widgetId: id };
  },

  removeWidget: (widgetId) => {
    withPersist(get, set, (s) => ({
      layouts: s.layouts.map((l) => {
        if (l.id !== s.activeLayoutId) return l;
        return {
          ...l,
          widgets: l.widgets.filter((w) => w.id !== widgetId),
          grid: l.grid.filter((g) => g.i !== widgetId),
        };
      }),
    }));
  },

  updateWidget: (widgetId, patch) => {
    withPersist(get, set, (s) => ({
      layouts: s.layouts.map((l) => {
        if (l.id !== s.activeLayoutId) return l;
        return {
          ...l,
          widgets: l.widgets.map((w) =>
            w.id === widgetId ? { ...w, ...patch } : w,
          ),
        };
      }),
    }));
  },
}));

export function getActiveLayout(
  state: Pick<DeskWorkspaceState, "layouts" | "activeLayoutId">,
): DeskLayout | null {
  if (!state.activeLayoutId) return null;
  return state.layouts.find((l) => l.id === state.activeLayoutId) ?? null;
}
