import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DESK_STORAGE_KEY } from "@/lib/desk/limits";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

describe("desk-workspace-store", () => {
  let storage: Map<string, string>;

  beforeEach(() => {
    storage = new Map();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value);
        },
        removeItem: (key: string) => {
          storage.delete(key);
        },
        clear: () => storage.clear(),
      },
    });
    useDeskWorkspaceStore.setState({
      v: 1,
      layouts: [],
      activeLayoutId: null,
      ready: false,
      layoutBusy: false,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hydrates empty and creates from preset", () => {
    useDeskWorkspaceStore.getState().hydrate();
    expect(useDeskWorkspaceStore.getState().ready).toBe(true);
    const ok = useDeskWorkspaceStore
      .getState()
      .createFromPreset("securities", "证券交易");
    expect(ok).toBe(true);
    const state = useDeskWorkspaceStore.getState();
    expect(state.layouts).toHaveLength(1);
    expect(state.activeLayoutId).toBe(state.layouts[0]!.id);
    expect(storage.get(DESK_STORAGE_KEY)).toBeTruthy();
  });

  it("blocks layout creation at cap", () => {
    useDeskWorkspaceStore.getState().hydrate();
    for (let i = 0; i < 8; i += 1) {
      expect(
        useDeskWorkspaceStore.getState().createFromPreset("blank", `L${i}`),
      ).toBe(true);
    }
    expect(
      useDeskWorkspaceStore.getState().createFromPreset("blank", "overflow"),
    ).toBe(false);
  });

  it("enforces chart widget cap", () => {
    useDeskWorkspaceStore.getState().hydrate();
    useDeskWorkspaceStore.getState().createFromPreset("blank", "Charts");
    for (let i = 0; i < 4; i += 1) {
      const r = useDeskWorkspaceStore.getState().addWidget("chart");
      expect(r.ok).toBe(true);
    }
    const blocked = useDeskWorkspaceStore.getState().addWidget("chart");
    expect(blocked).toEqual({ ok: false, reason: "chart-cap" });
  });

  it("falls back on corrupt storage", () => {
    storage.set(DESK_STORAGE_KEY, "{not-json");
    useDeskWorkspaceStore.getState().hydrate();
    expect(useDeskWorkspaceStore.getState().layouts).toEqual([]);
    expect(useDeskWorkspaceStore.getState().ready).toBe(true);
  });
});
