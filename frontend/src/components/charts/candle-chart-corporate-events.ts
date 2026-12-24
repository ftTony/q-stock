/** Corporate-action markers on the K-line X-axis (splits / dividends). */

import type { CorporateEvent, CorporateEventKind } from "@/lib/market/corporate-events";

export const CORPORATE_EVENTS_GROUP = "corporate-events";
/** Bumped whenever figure geometry changes — klinecharts keeps the first register. */
export const CORPORATE_EVENT_OVERLAY = "corporateEventAxis";

/** Cap overlays — a long history with quarterly dividends must not storm the axis. */
export const CORPORATE_EVENTS_MAX = 60;

export type ChartCorporateMarker = {
  id: string;
  kind: CorporateEventKind;
  /** Unix ms — snapped to a bar timestamp so the icon sits on a date tick. */
  timeMs: number;
  /** Short letter kept for the change key / legacy callers (D/S/R). */
  letter: string;
  /** Full detail for the tooltip (e.g. "2017/08/22  1股派息0.14USD"). */
  detail: string;
  /** Futu-style detail line without the date (e.g. "1股拆为10股"). */
  actionText: string;
  /** Localized date shown in the popup (e.g. "2024/06/10"). */
  dateText: string;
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

/** Futu paints every corporate-action chip the same gold "coin" colour. */
const CORP_COIN = "#e3a008";
const CORP_COIN_ACTIVE = "#2f6bff";

const LETTERS: Record<CorporateEventKind, string> = {
  split: "S",
  reverseSplit: "R",
  exDividend: "D",
};

/**
 * Futu-style axis chip: a small gold coin (ring + inner dot), drawn on the
 * x-axis pane. extendData encodes "<color>|<active>|<id>" and is read back at
 * draw time so a single registered overlay serves every event. The coin is a
 * uniform gold circle; the active (hovered) one turns blue with three dots
 * ("...") inside — exactly like Futu's hovered corporate-action marker.
 */
export function ensureCorporateEventOverlay(registerOverlay: RegisterOverlay) {
  if (registeredNames.has(CORPORATE_EVENT_OVERLAY)) return;
  registeredNames.add(CORPORATE_EVENT_OVERLAY);
  registerOverlay({
    name: CORPORATE_EVENT_OVERLAY,
    totalStep: 1,
    needDefaultPointFigure: false,
    createXAxisFigures: ({
      overlay,
      bounding,
      xAxis,
    }: {
      overlay: { extendData?: unknown; points?: Array<{ timestamp: number }> };
      bounding: { width: number; height: number };
      xAxis: { convertTimestampToPixel: (t: number) => number } | null;
    }) => {
      if (!xAxis) return [];
      const timestamp = overlay.points?.[0]?.timestamp;
      if (timestamp == null) return [];
      const x = xAxis.convertTimestampToPixel(timestamp);
      if (!Number.isFinite(x)) return [];
      const raw = String(overlay.extendData ?? "");
      const parts = raw.split("|");
      const active = parts[1] === "1";
      const color = active ? CORP_COIN_ACTIVE : CORP_COIN;
      const cy = bounding.height / 2;
      const r = 7;
      const ring = {
        type: "circle",
        attrs: { x, y: cy, r },
        styles: {
          color,
          style: "stroke",
          borderSize: 1.5,
          borderColor: color,
        },
        ignoreEvent: true,
      };
      if (active) {
        // Hovered coin shows three dots ("...") like Futu's active marker.
        return [
          ring,
          ...[-3.2, 0, 3.2].map((dx) => ({
            type: "circle",
            attrs: { x: x + dx, y: cy, r: 1.1 },
            styles: { color, style: "fill", borderSize: 0 },
            ignoreEvent: true,
          })),
        ];
      }
      return [
        ring,
        {
          type: "circle",
          attrs: { x, y: cy, r: 2.4 },
          styles: { color, style: "fill", borderSize: 0 },
          ignoreEvent: true,
        },
      ];
    },
  });
}

/** Snap an event time onto the nearest bar at/before it (icons must sit on a date tick). */
export function snapCorporateEventBar(
  timeMs: number,
  bars: Array<{ time: number }>,
): { timeMs: number } | null {
  if (!bars.length || !Number.isFinite(timeMs)) return null;
  const first = bars[0].time * 1000;
  const last = bars[bars.length - 1].time * 1000;
  if (timeMs < first || timeMs > last + 36 * 3600 * 1000) return null;
  let snapped: number | null = null;
  for (const b of bars) {
    const t = b.time * 1000;
    if (t <= timeMs) snapped = t;
    else break;
  }
  return { timeMs: snapped ?? first };
}

const fmtFactor = (f: number): string => {
  const r = Math.round(f * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/\.?0+$/, "");
};

const fmtDate = (timeMs: number): string => {
  const d = new Date(timeMs);
  const p2 = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}/${p2(d.getUTCMonth() + 1)}/${p2(d.getUTCDate())}`;
};

/** Build display markers from API events + loaded bars (locale-aware labels). */
export function corporateEventsToMarkers(
  events: CorporateEvent[],
  bars: Array<{ time: number }>,
  labels: {
    split: string;
    reverseSplit: string;
    exDividend: string;
    /** ICU-ready formatter — pass ratio as `{n}`. */
    formatSplitDetail: (n: string) => string;
    formatReverseSplitDetail: (n: string) => string;
  },
): ChartCorporateMarker[] {
  const out: Array<Omit<ChartCorporateMarker, "timeMs"> & { rawTimeMs: number }> = [];
  for (const ev of events) {
    const dateText = fmtDate(ev.time * 1000);
    let actionText: string;
    if (ev.detail) {
      // Provider copy (Futu desc_sc / desc_en) — already locale-picked upstream.
      actionText = ev.detail;
    } else if (ev.kind === "split" || ev.kind === "reverseSplit") {
      const n = fmtFactor(ev.kind === "split" ? ev.factor : 1 / ev.factor);
      actionText =
        ev.kind === "split"
          ? labels.formatSplitDetail(n)
          : labels.formatReverseSplitDetail(n);
    } else {
      const pct = Math.round((ev.factor - 1) * 1000) / 10;
      actionText =
        pct > 0
          ? `${labels.exDividend} ${pct.toFixed(1)}%`
          : labels.exDividend;
    }
    out.push({
      id: `ev-${ev.time}-${ev.kind}`,
      kind: ev.kind,
      letter: LETTERS[ev.kind],
      actionText,
      dateText,
      detail: `${dateText}  ${actionText}`,
      rawTimeMs: ev.time * 1000,
    });
  }
  // Latest events win when capping.
  out.sort((a, b) => a.rawTimeMs - b.rawTimeMs);
  const capped = out.slice(-CORPORATE_EVENTS_MAX);
  return capped
    .map((m) => {
      const bar = snapCorporateEventBar(m.rawTimeMs, bars);
      if (bar == null) return null;
      return {
        id: m.id,
        kind: m.kind,
        letter: m.letter,
        detail: m.detail,
        actionText: m.actionText,
        dateText: m.dateText,
        timeMs: bar.timeMs,
      };
    })
    .filter((m): m is ChartCorporateMarker => m !== null);
}

/** Replace all corporate-event overlays. Safe to call when chart is ready. */
export function syncCorporateEvents(
  chart: OverlayHost | null | undefined,
  markers: ChartCorporateMarker[],
  activeId?: string | null,
) {
  if (!chart) return;
  chart.removeOverlay({ groupId: CORPORATE_EVENTS_GROUP });
  if (!markers.length) return;
  for (const m of markers) {
    chart.createOverlay({
      name: CORPORATE_EVENT_OVERLAY,
      id: `corp-${m.id}`,
      groupId: CORPORATE_EVENTS_GROUP,
      lock: true,
      points: [{ timestamp: m.timeMs, value: 0 }],
      extendData: `${CORP_COIN}|${m.id === activeId ? "1" : "0"}|${m.id}`,
    });
  }
}
