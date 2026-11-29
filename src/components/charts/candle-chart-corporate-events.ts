/** Corporate-action markers on the K-line (splits / reverse splits / ex-div). */

import type { CorporateEvent, CorporateEventKind } from "@/lib/market/corporate-events";

export const CORPORATE_EVENTS_GROUP = "corporate-events";
/** Bumped whenever figure geometry changes — klinecharts keeps the first register. */
export const CORPORATE_EVENT_OVERLAY = "corporateEventTag";

/** Cap overlays — a long history with monthly dividends must not storm the pane. */
export const CORPORATE_EVENTS_MAX = 40;

export type ChartCorporateMarker = {
  id: string;
  kind: CorporateEventKind;
  /** Unix ms — snapped to a bar timestamp for display. */
  timeMs: number;
  /** Y anchor for the annotation (bar high, lifted slightly above the candle). */
  value: number;
  /** Short chip label, e.g. 1拆4 / 5合1 / 除息. */
  label: string;
};

type OverlayHost = {
  removeOverlay: (filter?: { groupId?: string }) => void;
  createOverlay: (value: {
    name: string;
    id?: string;
    groupId?: string;
    lock?: boolean;
    points: Array<{ timestamp: number; value: number }>;
    extendData?: string;
    styles?: Record<string, unknown>;
  }) => unknown;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- chart lib template variance
type RegisterOverlay = (template: any) => void;

const registeredNames = new Set<string>();

const KIND_COLORS: Record<CorporateEventKind, string> = {
  split: "#7c3aed",
  reverseSplit: "#b45309",
  exDividend: "#0e7490",
};

/**
 * Small diamond + label chip above the candle. Encoded extendData keeps the
 * overlay generic: "<color>|<label>".
 */
export function ensureCorporateEventOverlay(registerOverlay: RegisterOverlay) {
  if (registeredNames.has(CORPORATE_EVENT_OVERLAY)) return;
  registeredNames.add(CORPORATE_EVENT_OVERLAY);
  registerOverlay({
    name: CORPORATE_EVENT_OVERLAY,
    totalStep: 1,
    needDefaultPointFigure: false,
    createPointFigures: ({
      overlay,
      coordinates,
    }: {
      overlay: { extendData?: unknown };
      coordinates: Array<{ x: number; y: number }>;
    }) => {
      const raw = String(overlay.extendData ?? "");
      const sep = raw.indexOf("|");
      const fill = sep >= 0 ? raw.slice(0, sep) : "#7c3aed";
      const text = sep >= 0 ? raw.slice(sep + 1) : raw || "·";
      const x = coordinates[0]?.x ?? 0;
      const y = coordinates[0]?.y ?? 0;
      const stem = 10;
      const tipY = y - stem;
      const half = 3.5;
      return [
        {
          type: "polygon",
          attrs: {
            points: [
              { x, y: tipY - half },
              { x: x + half, y: tipY },
              { x, y: tipY + half },
              { x: x - half, y: tipY },
            ],
          },
          styles: { color: fill, style: "fill", borderSize: 0 },
          ignoreEvent: true,
        },
        {
          type: "line",
          attrs: {
            coordinates: [
              { x, y: tipY },
              { x, y: y - 1 },
            ],
          },
          styles: { color: fill, style: "solid", size: 1 },
          ignoreEvent: true,
        },
        {
          type: "text",
          attrs: {
            x,
            y: tipY - half - 1,
            text,
            align: "center",
            baseline: "bottom",
          },
          styles: {
            style: "fill",
            color: "#ffffff",
            backgroundColor: fill,
            size: 10,
            weight: "600",
            family: "system-ui, -apple-system, sans-serif",
            borderRadius: 2,
            paddingLeft: 4,
            paddingRight: 4,
            paddingTop: 1,
            paddingBottom: 1,
            borderSize: 0,
            borderColor: "transparent",
          },
          ignoreEvent: true,
        },
      ];
    },
  });
}

/** Snap an event time onto the nearest bar at/before it (annotations must sit on a candle). */
export function snapCorporateEventBar(
  timeMs: number,
  bars: Array<{ time: number; high?: number }>,
): { timeMs: number; value: number } | null {
  if (!bars.length || !Number.isFinite(timeMs)) return null;
  const first = bars[0].time * 1000;
  const last = bars[bars.length - 1].time * 1000;
  if (timeMs < first || timeMs > last + 36 * 3600 * 1000) return null;
  let snapped: { timeMs: number; value: number } | null = null;
  for (const b of bars) {
    const t = b.time * 1000;
    if (t <= timeMs) {
      snapped = { timeMs: t, value: Number(b.high) || 0 };
    } else break;
  }
  return snapped ?? { timeMs: first, value: Number(bars[0].high) || 0 };
}

const fmtFactor = (f: number): string => {
  const r = Math.round(f * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, "");
};

/** Build display markers from API events + loaded bars (locale-aware labels). */
export function corporateEventsToMarkers(
  events: CorporateEvent[],
  bars: Array<{ time: number; high?: number }>,
  labels: { split: string; reverseSplit: string; exDividend: string },
  zh: boolean,
): ChartCorporateMarker[] {
  const out: ChartCorporateMarker[] = [];
  for (const ev of events) {
    if (ev.kind === "split" || ev.kind === "reverseSplit") {
      // factor 4 → 1拆4 / 4:1 ; factor 0.2 → 5合1 / 1:5
      const n = fmtFactor(ev.kind === "split" ? ev.factor : 1 / ev.factor);
      const label = zh
        ? ev.kind === "split"
          ? `1拆${n}`
          : `${n}合1`
        : ev.kind === "split"
          ? `${n}:1`
          : `1:${n}`;
      out.push({
        id: `ev-${ev.time}-${ev.kind}`,
        kind: ev.kind,
        timeMs: ev.time * 1000,
        value: 0,
        label,
      });
    } else {
      const pct = Math.round((ev.factor - 1) * 1000) / 10;
      const label =
        zh || !(pct > 0)
          ? labels.exDividend
          : `${labels.exDividend} ${pct.toFixed(1)}%`;
      out.push({
        id: `ev-${ev.time}-exDiv`,
        kind: ev.kind,
        timeMs: ev.time * 1000,
        value: 0,
        label,
      });
    }
  }
  // Latest events win when capping.
  out.sort((a, b) => a.timeMs - b.timeMs);
  const capped = out.slice(-CORPORATE_EVENTS_MAX);
  return capped
    .map((m) => {
      const bar = snapCorporateEventBar(m.timeMs, bars);
      if (bar == null) return null;
      return {
        ...m,
        timeMs: bar.timeMs,
        // Anchor just above the candle high.
        value: bar.value > 0 ? bar.value * 1.005 : 0,
      };
    })
    .filter((m): m is ChartCorporateMarker => m !== null);
}

/** Replace all corporate-event overlays. Safe to call when chart is ready. */
export function syncCorporateEvents(
  chart: OverlayHost | null | undefined,
  markers: ChartCorporateMarker[],
) {
  if (!chart) return;
  chart.removeOverlay({ groupId: CORPORATE_EVENTS_GROUP });
  if (!markers.length) return;
  for (const m of markers) {
    const fill = KIND_COLORS[m.kind] ?? "#7c3aed";
    chart.createOverlay({
      name: CORPORATE_EVENT_OVERLAY,
      id: `corp-${m.id}`,
      groupId: CORPORATE_EVENTS_GROUP,
      lock: true,
      points: [{ timestamp: m.timeMs, value: m.value }],
      extendData: `${fill}|${m.label}`,
      styles: {
        polygon: { color: fill, style: "fill", borderSize: 0 },
        line: { color: fill, style: "solid", size: 1 },
        text: {
          color: "#ffffff",
          backgroundColor: fill,
          size: 10,
          weight: "600",
          family: "system-ui, -apple-system, sans-serif",
          borderRadius: 2,
          paddingLeft: 4,
          paddingRight: 4,
          paddingTop: 1,
          paddingBottom: 1,
          borderSize: 0,
          borderColor: "transparent",
        },
      },
    });
  }
}
