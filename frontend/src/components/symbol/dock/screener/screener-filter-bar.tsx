"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useMounted } from "@/hooks/use-mounted";
import { qtPortalShellClass } from "@/components/ui/qt-portal-shell";
import type {
  ScreenerFactor,
  ScreenerFilters,
  ScreenerMarket,
  ScreenerRange,
  ScreenerRow,
  ScreenerSortField,
  SortDirection,
} from "@/lib/market/screener-model";
import { countScreenerRanges } from "@/lib/market/screener-model";
import { QtSelect } from "@/components/ui/qt-select";
import { DEFAULT_COLUMNS } from "./screener-columns";

type Props = {
  market: ScreenerMarket;
  onMarketChange: (market: ScreenerMarket) => void;
  preset: NonNullable<ScreenerFilters["preset"]>;
  onPresetChange: (preset: NonNullable<ScreenerFilters["preset"]>) => void;
  filters: ScreenerFilters;
  onFiltersChange: (filters: ScreenerFilters) => void;
  sortField: ScreenerSortField;
  sortDirection: SortDirection;
  onSortChange: (field: ScreenerSortField, direction: SortDirection) => void;
  count: number;
  loaded: number;
  /** Loaded rows; used to show the "匹配: N" count for each condition. */
  sample?: ScreenerRow[];
};

const MARKETS: ScreenerMarket[] = ["stock", "hk", "cn"];
const PRESETS: NonNullable<ScreenerFilters["preset"]>[] = [
  "all",
  "up",
  "down",
  "up3",
  "down3",
];

/** App 直角: the drawer (.qt-portal-shell) maps --radius-control to 0. */
const chip =
  "shrink-0 rounded-[var(--radius-control)] border border-[var(--aw-hairline,var(--border))] px-2.5 py-1 text-[11px] leading-none text-[var(--muted)] transition-colors hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)]";
const chipActive =
  "border-transparent bg-[var(--brand)] text-white hover:bg-[var(--brand)] hover:text-white";
const tabActive =
  "border-[var(--brand)] bg-[var(--panel)] text-[var(--brand)] hover:text-[var(--brand)]";
/** Compact trigger for QtSelect, matching the screener's 11px density. */
const selectTrigger =
  "h-8 px-2.5 text-[11px]";

type PanelPos = { top: number; left: number; width: number; maxHeight: number };

type FactorDef = {
  field: ScreenerFactor;
  labelKey: string;
  /** Literal unit (e.g. "%") or an i18n key for localized units. */
  unit?: string;
  unitKey?: string;
  /** Display ticks; stored values are tick × scale. */
  bounds: number[];
  scale?: number;
};

type GroupDef = {
  id: string;
  labelKey: string;
  factors: FactorDef[];
};

const PCT = [-20, 0, 10, 30, 50];
const POS_PCT = [0, 10, 20, 40, 60];
const YI = [10, 100, 500, 1000, 5000];

/** Factor groups follow the Futu / Longbridge conditional screener layout. */
const GROUPS: GroupDef[] = [
  {
    id: "scope",
    labelKey: "screenerGroupScope",
    factors: [
      { field: "price", labelKey: "screenerCondPrice", bounds: [10, 50, 100, 500, 1000] },
      { field: "percentChange", labelKey: "screenerCondChange", unit: "%", bounds: [-10, -5, 0, 5, 10] },
    ],
  },
  {
    id: "scale",
    labelKey: "screenerGroupScale",
    factors: [
      { field: "marketCap", labelKey: "screenerCondMarketCap", unitKey: "screenerUnitYi", bounds: YI },
      { field: "floatMarketCap", labelKey: "screenerCondFloatCap", unitKey: "screenerUnitYi", bounds: YI },
      { field: "netProfit", labelKey: "screenerCondNetProfit", unitKey: "screenerUnitYi", bounds: [1, 10, 50, 100, 500] },
      { field: "netAssets", labelKey: "screenerCondNetAssets", unitKey: "screenerUnitYi", bounds: [10, 100, 500, 1000, 5000] },
      { field: "revenue", labelKey: "screenerCondRevenue", unitKey: "screenerUnitYi", bounds: [10, 100, 500, 1000, 5000] },
    ],
  },
  {
    id: "efficiency",
    labelKey: "screenerGroupEfficiency",
    factors: [
      { field: "roe", labelKey: "screenerCondRoe", unit: "%", bounds: PCT },
      { field: "netProfitMargin", labelKey: "screenerCondNetMargin", unit: "%", bounds: POS_PCT },
      { field: "grossMargin", labelKey: "screenerCondGrossMargin", unit: "%", bounds: POS_PCT },
      { field: "debtRatio", labelKey: "screenerCondDebtRatio", unit: "%", bounds: [20, 40, 60, 80] },
    ],
  },
  {
    id: "growth",
    labelKey: "screenerGroupGrowth",
    factors: [
      { field: "netProfitGrowth", labelKey: "screenerCondProfitGrowth", unit: "%", bounds: PCT },
      { field: "revenueGrowth", labelKey: "screenerCondRevenueGrowth", unit: "%", bounds: PCT },
      { field: "change5d", labelKey: "screenerCondChange5d", unit: "%", bounds: PCT },
    ],
  },
  {
    id: "shareholder",
    labelKey: "screenerGroupShareholder",
    factors: [
      { field: "dividendYield", labelKey: "screenerCondDividend", unit: "%", bounds: [1, 3, 5, 10] },
      { field: "dividendYieldTtm", labelKey: "screenerCondDividendTtm", unit: "%", bounds: [1, 3, 5, 10] },
      { field: "eps", labelKey: "screenerCondEps", bounds: [1, 5, 10, 50] },
      { field: "netAssetPerShare", labelKey: "screenerCondNetAssetPerShare", bounds: [1, 5, 10, 50, 100] },
    ],
  },
  {
    id: "valuation",
    labelKey: "screenerGroupValuation",
    factors: [
      { field: "peTtm", labelKey: "screenerCondPeTtm", bounds: [5, 10, 20, 50, 100] },
      { field: "peStatic", labelKey: "screenerCondPeStatic", bounds: [5, 10, 20, 50, 100] },
      { field: "pb", labelKey: "screenerCondPb", bounds: [1, 3, 5, 10, 20] },
    ],
  },
  {
    id: "trading",
    labelKey: "screenerGroupTrading",
    factors: [
      { field: "turnover", labelKey: "screenerCondTurnover", unitKey: "screenerUnitYi", bounds: [1, 10, 50, 100, 500], scale: 1e8 },
      { field: "volume", labelKey: "screenerCondVolume", unitKey: "screenerUnitWanShares", bounds: [10, 100, 1000, 10000], scale: 1e4 },
      { field: "turnoverRate", labelKey: "screenerCondTurnoverRate", unit: "%", bounds: [1, 3, 5, 10, 20] },
      { field: "volumeRatio", labelKey: "screenerCondVolumeRatio", bounds: [0.5, 1, 2, 5, 10] },
      { field: "bidAskRatio", labelKey: "screenerCondBidAskRatio", unit: "%", bounds: [-50, 0, 50] },
      { field: "amplitude", labelKey: "screenerCondAmplitude", unit: "%", bounds: [1, 3, 5, 10, 20] },
    ],
  },
  {
    id: "technical",
    labelKey: "screenerGroupTechnical",
    factors: [
      { field: "change20d", labelKey: "screenerCondChange20d", unit: "%", bounds: PCT },
      { field: "position52w", labelKey: "screenerCondPosition52w", unit: "%", bounds: [30, 50, 70, 90, 100] },
    ],
  },
];

const ALL_FACTORS: FactorDef[] = GROUPS.flatMap((group) => group.factors);

type Option = { label: string; range?: ScreenerRange };

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function optionsFor(def: FactorDef, all: string, unitLabel = ""): Option[] {
  const scale = def.scale ?? 1;
  const bounds = def.bounds.map((b) => b * scale);
  const unit = def.unit ?? unitLabel;
  const display = (v: number) => `${fmt(v / scale)}${unit}`;
  const options: Option[] = [{ label: all }];
  options.push({ label: `< ${display(bounds[0])}`, range: { max: bounds[0] } });
  for (let i = 0; i < bounds.length - 1; i++) {
    options.push({
      label: `${display(bounds[i])} ~ ${display(bounds[i + 1])}`,
      range: { min: bounds[i], max: bounds[i + 1] },
    });
  }
  options.push({
    label: `> ${display(bounds[bounds.length - 1])}`,
    range: { min: bounds[bounds.length - 1] },
  });
  return options;
}

function optionIndex(def: FactorDef, range: ScreenerRange | undefined): number {
  if (!range || (range.min == null && range.max == null)) return 0;
  const options = optionsFor(def, "");
  const index = options.findIndex(
    (option) =>
      option.range &&
      option.range.min === range.min &&
      option.range.max === range.max,
  );
  return index < 0 ? 0 : index;
}

const SORT_FIELDS: { field: ScreenerSortField; labelKey: string }[] = [
  { field: "percentChange", labelKey: "screenerColChangePct" },
  { field: "change", labelKey: "screenerColChange" },
  { field: "price", labelKey: "screenerColLast" },
  { field: "marketCap", labelKey: "screenerColMarketCap" },
  { field: "floatMarketCap", labelKey: "screenerCondFloatCap" },
  { field: "roe", labelKey: "screenerCondRoe" },
  { field: "netProfitMargin", labelKey: "screenerCondNetMargin" },
  { field: "revenueGrowth", labelKey: "screenerCondRevenueGrowth" },
  { field: "dividendYieldTtm", labelKey: "screenerCondDividendTtm" },
  { field: "peTtm", labelKey: "screenerColPe" },
  { field: "pb", labelKey: "screenerCondPb" },
  { field: "turnover", labelKey: "screenerColTurnover" },
  { field: "volume", labelKey: "screenerColVolume" },
  { field: "turnoverRate", labelKey: "screenerColTurnoverRate" },
  { field: "volumeRatio", labelKey: "screenerColVolumeRatio" },
  { field: "bidAskRatio", labelKey: "screenerColBidAskRatio" },
  { field: "amplitude", labelKey: "screenerColAmplitude" },
  { field: "peStatic", labelKey: "screenerColPeStatic" },
  { field: "change5d", labelKey: "screenerColChange5d" },
  { field: "change20d", labelKey: "screenerCondChange20d" },
];

/** Reference: Futu stock-screen / Longbridge screener factor groups. */
export function ScreenerFilterBar({
  market,
  onMarketChange,
  preset,
  onPresetChange,
  filters,
  onFiltersChange,
  sortField,
  sortDirection,
  onSortChange,
  count,
  loaded,
  sample = [],
}: Props) {
  const t = useTranslations("symbol");
  const tm = useTranslations("market");
  const tCommon = useTranslations("common");
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [draft, setDraft] = useState<ScreenerFilters>(filters);
  const [panelPos, setPanelPos] = useState<PanelPos | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const groupRowRef = useRef<HTMLDivElement>(null);
  const groupTabRefs = useRef<Partial<Record<string, HTMLButtonElement | null>>>({});
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useMounted();

  useEffect(() => {
    if (openGroup) setDraft(filters);
  }, [openGroup, filters]);

  /** Float the condition panel above the table, anchored to the *clicked*
      group tab (not the whole tab row, which made it always open at the far
      left). Portal to body so the drawer's `overflow: hidden` cannot clip it. */
  useLayoutEffect(() => {
    if (!openGroup) {
      setPanelPos(null);
      return;
    }
    const place = () => {
      const anchor = groupTabRefs.current[openGroup] ?? groupRowRef.current;
      if (!anchor) return;
      const r = anchor.getBoundingClientRect();
      const container = stripRef.current?.getBoundingClientRect();
      const gap = 6;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Keep the card inside the drawer body, never over the side icon rail.
      const minLeft = Math.max(12, (container?.left ?? 0) + 12);
      const maxRight = Math.min(vw - 12, (container?.right ?? vw) - 12);
      const width = Math.min(560, Math.max(320, maxRight - minLeft));
      // Right-align to the trigger tab, then clamp to the drawer/viewport.
      let left = r.right - width;
      if (left < minLeft) left = minLeft;
      if (left + width > maxRight) left = Math.max(minLeft, maxRight - width);
      const below = vh - r.bottom - gap - 12;
      const above = r.top - gap - 12;
      const preferBelow = below >= 220 || below >= above;
      const maxHeight = Math.min(440, Math.max(180, preferBelow ? below : above));
      const top = preferBelow
        ? r.bottom + gap
        : Math.max(12, r.top - gap - maxHeight);
      setPanelPos({ top, left, width, maxHeight });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [openGroup]);

  useEffect(() => {
    if (!openGroup && !sortOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && stripRef.current?.contains(target)) return;
      if (target && panelRef.current?.contains(target)) return;
      // QtSelect renders its listbox in a body portal; picking an option must
      // not count as "outside" and collapse the condition panel mid-interaction.
      if (
        target instanceof Element &&
        target.closest("[role='listbox']")
      ) {
        return;
      }
      setOpenGroup(null);
      setSortOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenGroup(null);
        setSortOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openGroup, sortOpen]);

  const activeCount = countScreenerRanges(filters) + (preset !== "all" ? 1 : 0);
  const draftCount = countScreenerRanges(draft) + (draft.preset !== "all" ? 1 : 0);
  const groupCount = (group: GroupDef) =>
    group.factors.filter((f) => {
      const range = filters.ranges?.[f.field];
      return range != null && (range.min != null || range.max != null);
    }).length + (group.id === "scope" && preset !== "all" ? 1 : 0);

  const marketLabel = (m: ScreenerMarket) =>
    m === "stock" ? tm("stocks") : m === "hk" ? tm("hk") : tm("cn");

  const sampleMatches = useMemo(() => {
    const result: Partial<Record<ScreenerFactor, number>> = {};
    for (const def of ALL_FACTORS) {
      result[def.field] = sample.filter((row) => {
        const value = row[def.field];
        return value != null && Number.isFinite(value);
      }).length;
    }
    return result;
  }, [sample]);

  const setRange = (field: ScreenerFactor, range: ScreenerRange | undefined) => {
    setDraft((prev) => {
      const next = { ...prev.ranges };
      if (range) next[field] = range;
      else delete next[field];
      return { ...prev, ranges: next };
    });
  };

  const applyFilters = () => {
    if (draft.preset !== preset) onPresetChange(draft.preset ?? "all");
    onFiltersChange(draft);
    setOpenGroup(null);
  };

  const resetFilters = () => {
    const empty: ScreenerFilters = { preset: "all", ranges: {} };
    setDraft(empty);
    onPresetChange("all");
    onFiltersChange(empty);
    setOpenGroup(null);
  };

  const activeGroup = GROUPS.find((group) => group.id === openGroup);
  // Body portal leaves `.aw`; keep App 直角 tokens without the parchment bg.
  const portalShell = qtPortalShellClass(stripRef.current);

  return (
    <div ref={stripRef} className="relative shrink-0 border-b border-[var(--border)] px-3 py-2.5">
      {/* Quick scope first: market, presets and sort. */}
      <div className="flex flex-wrap items-center gap-1.5">
        {MARKETS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onMarketChange(m)}
            className={`${chip} ${market === m ? chipActive : ""}`}
          >
            {marketLabel(m)}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-[var(--border)]" />
        {PRESETS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onPresetChange(id)}
            className={`${chip} ${preset === id ? chipActive : ""}`}
          >
            {t(
              id === "all"
                ? "screenerAll"
                : id === "up"
                  ? "screenerUp"
                  : id === "down"
                    ? "screenerDown"
                    : id === "up3"
                      ? "screenerUp3"
                      : "screenerDown3",
            )}
          </button>
        ))}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpenGroup(null);
              setSortOpen((v) => !v);
            }}
            aria-expanded={sortOpen}
            className={`${chip} ${sortField !== "percentChange" || sortDirection === "asc" ? chipActive : ""}`}
          >
            {t(
              DEFAULT_COLUMNS.find((c) => c.key === sortField)?.labelKey ??
                SORT_FIELDS.find((c) => c.field === sortField)?.labelKey ??
                "screenerColChangePct",
            )}
            <span className="ml-1">{sortDirection === "desc" ? "↓" : "↑"}</span>
          </button>
          {sortOpen ? (
            <div className="qt-scroll absolute right-0 top-full z-30 mt-1.5 max-h-72 w-48 overflow-auto rounded-[var(--radius-sm)] border border-[var(--border)] !bg-[var(--panel)] p-1.5 shadow-[0_12px_40px_rgba(15,23,42,0.16)]">
              {SORT_FIELDS.map((item) => (
                <button
                  key={item.field}
                  type="button"
                  onClick={() => {
                    onSortChange(item.field, sortDirection);
                    setSortOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] transition-colors hover:bg-[var(--aw-parchment,var(--surface-2))] ${
                    sortField === item.field
                      ? "text-[var(--brand)]"
                      : "text-[var(--foreground)]"
                  }`}
                >
                  {t(item.labelKey)}
                  {sortField === item.field ? (
                    <span>{sortDirection === "desc" ? "↓" : "↑"}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Group tabs anchor the floating condition panel. */}
      <div ref={groupRowRef} className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className={`${chip} cursor-default`}>
          {t("screenerApplied")} ({activeCount})
        </span>
        {GROUPS.map((group) => {
          const n = groupCount(group);
          return (
            <button
              key={group.id}
              ref={(node) => {
                groupTabRefs.current[group.id] = node;
              }}
              type="button"
              onClick={() => {
                setSortOpen(false);
                setOpenGroup((v) => (v === group.id ? null : group.id));
              }}
              aria-expanded={openGroup === group.id}
              className={`${chip} ${openGroup === group.id || n > 0 ? tabActive : ""}`}
            >
              {t(group.labelKey)}
              {n > 0 ? ` (${n})` : ""}
            </button>
          );
        })}
      </div>

      {/* Floating card: white canvas + hairline + soft shadow, like the price
          alert popover. No tinted inline surface, no nested divider lines. */}
      {mounted && activeGroup && panelPos
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label={t(activeGroup.labelKey)}
              style={{
                top: panelPos.top,
                left: panelPos.left,
                width: panelPos.width,
                maxHeight: panelPos.maxHeight,
              }}
              className={`${portalShell} fixed z-[100] flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--panel)] shadow-[0_12px_40px_rgba(15,23,42,0.18)]`}
            >
              <div className="flex shrink-0 items-start justify-between gap-3 px-3 pb-2 pt-2.5">
                <div className="min-w-0">
                  <span className="block text-[12px] font-medium leading-none text-[var(--foreground)]">
                    {t(activeGroup.labelKey)}
                  </span>
                  <span className="mt-1.5 block text-[10px] text-[var(--muted)]">
                    {t("screenerMatchHint")} · {t("screenerLoaded", { count: loaded })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenGroup(null)}
                  aria-label={tCommon("close")}
                  className="-mr-1 -mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--muted)] transition-colors hover:bg-[var(--brand-soft)] hover:text-[var(--brand-text)]"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="qt-scroll grid min-h-0 flex-1 grid-cols-2 gap-x-4 gap-y-2.5 overflow-y-auto px-3 pb-3">
                {activeGroup.factors.map((def) => {
                  const unitLabel = def.unit ?? (def.unitKey ? t(def.unitKey) : "");
                  const options = optionsFor(def, t("screenerAll"), unitLabel);
                  const selected = optionIndex(def, draft.ranges?.[def.field]);
                  const matches = sampleMatches[def.field] ?? 0;
                  const label = `${t(def.labelKey)}${unitLabel ? ` (${unitLabel})` : ""}`;
                  return (
                    <div key={def.field} className="min-w-0">
                      <span className="mb-1 flex items-baseline justify-between gap-2 text-[10px] text-[var(--muted)]">
                        <span className="truncate">{label}</span>
                        <span className="shrink-0 tabular-nums opacity-70">
                          {t("screenerMatch", { count: matches })}
                        </span>
                      </span>
                      <QtSelect
                        className="w-full"
                        triggerClassName={selectTrigger}
                        aria-label={label}
                        value={String(selected)}
                        onChange={(value) =>
                          setRange(def.field, options[Number(value)]?.range)
                        }
                        options={options.map((option, index) => ({
                          value: String(index),
                          label: option.label,
                        }))}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2.5">
                <span className="text-[10px] text-[var(--muted)]">
                  {t("screenerApplied")} ({draftCount})
                </span>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--panel)] px-2.5 py-1 text-[11px] text-[var(--muted)] transition-colors hover:bg-[var(--sidebar-hover)] hover:text-[var(--foreground)]"
                  >
                    {t("screenerReset")}
                  </button>
                  <button
                    type="button"
                    onClick={applyFilters}
                    className="rounded-[var(--radius-control)] bg-[var(--brand)] px-3 py-1 text-[11px] text-[var(--on-brand)] transition-opacity hover:opacity-90"
                  >
                    {t("screenerApply")}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--muted)]">
        <span>{t("screenerFilterHint")}</span>
        <span className="tabular-nums">
          {t("screenerLoaded", { count: loaded })} · {t("screenerCount", { count })}
        </span>
      </div>
    </div>
  );
}
