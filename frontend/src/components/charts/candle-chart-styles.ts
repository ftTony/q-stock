import type {
  ChartCandleType,
  ChartCrosshairStyle,
} from "@/components/charts/candle-chart-settings";
import { resolveCandleType } from "@/components/charts/candle-chart-settings";
import type { OhlcvBar } from "@/lib/types";

export type ChartAxisChromeOpts = {
  showLastPriceLine?: boolean;
  showLastPriceLabel?: boolean;
  showYAxisTickLabels?: boolean;
  /** "" / omit = theme border. */
  yAxisBorderColor?: string;
  /** "" / omit = theme muted. */
  crosshairColor?: string;
  crosshairSize?: number;
  crosshairStyle?: ChartCrosshairStyle;
  showIndicatorLastValue?: boolean;
};

export type TipLabels = {
  time: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  corporateAction: string;
  /** Popup card title: "权益资料变动" / "Rights & Dividend Change". */
  corporateActionInfo: string;
};

export function toKLineData(bars: OhlcvBar[]) {
  return bars.map((b) => ({
    timestamp: b.time * 1000,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));
}

function readThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  const dark = document.documentElement.classList.contains("dark");
  return {
    up: styles.getPropertyValue("--up").trim() || "#e11d48",
    down: styles.getPropertyValue("--down").trim() || "#16a34a",
    fg: styles.getPropertyValue("--foreground").trim() || "#edf2ff",
    muted: styles.getPropertyValue("--muted").trim() || "#8b97ad",
    bg: styles.getPropertyValue("--panel").trim() || "#0f1520",
    border: styles.getPropertyValue("--border").trim() || "#1c2433",
    grid: dark ? "rgba(148,163,184,0.12)" : "rgba(100,116,139,0.18)",
  };
}

/** Chart PNG export fill — follows current theme panel. */
export function readChartExportBg(): string {
  if (typeof document === "undefined") return "#ffffff";
  const styles = getComputedStyle(document.documentElement);
  return styles.getPropertyValue("--panel").trim() || "#ffffff";
}

/** Map product chart type → klinecharts candle.type. */
export function toKlineCandleType(
  type: ChartCandleType,
): "area" | "candle_solid" | "candle_up_stroke" | "ohlc" {
  if (type === "ohlc") return "ohlc";
  // Line / markers / baseline / area share the area engine.
  if (
    type === "area" ||
    type === "line" ||
    type === "line_markers" ||
    type === "baseline"
  ) {
    return "area";
  }
  // 空心阳线：阳线描边、阴线实心（klinecharts candle_up_stroke）.
  if (type === "candle_stroke") return "candle_up_stroke";
  // high_low / column / solid / Heikin：实心实体（再靠颜色藏影线或藏实体）.
  return "candle_solid";
}

/** @deprecated Prefer resolveCandleType + toKlineCandleType */
export function candleTypeFromResolution(
  resolution: string,
): ReturnType<typeof toKlineCandleType> {
  return toKlineCandleType(resolveCandleType({}, resolution));
}

const AREA_LINE_BLUE = "#1677FF";
const BASELINE_STROKE = "#e3a008";

/**
 * Full `candle.area` slice. Must set every field — klinecharts merges styles,
 * so omitting lineColor after baseline leaves amber on line/area.
 */
export function buildAreaCandleStyle(
  type: ChartCandleType,
  opts: { live?: boolean; fg?: string } = {},
) {
  const live = Boolean(opts.live);
  const fg = opts.fg || "#edf2ff";
  const lineOnly = type === "line" || type === "line_markers";
  const markersOnly = type === "line_markers";
  const baselineOnly = type === "baseline";
  const lineColor = baselineOnly ? BASELINE_STROKE : AREA_LINE_BLUE;
  const backgroundColor = lineOnly
    ? "rgba(0,0,0,0)"
    : baselineOnly
      ? [
          { offset: 0, color: "rgba(227,160,8,0.28)" },
          { offset: 1, color: "rgba(227,160,8,0.02)" },
        ]
      : [
          { offset: 0, color: "rgba(22,119,255,0.01)" },
          { offset: 1, color: "rgba(22,119,255,0.2)" },
        ];
  // Native area.point = last-bar pulse only; per-bar dots = syncChartLineMarkers.
  const showPoint = markersOnly || (live && !lineOnly && !baselineOnly);
  return {
    lineSize: baselineOnly ? 1.5 : 1,
    lineColor,
    smooth: false,
    value: "close" as const,
    backgroundColor,
    point: {
      show: showPoint,
      color: markersOnly ? fg : lineColor,
      radius: markersOnly ? 2.5 : 4,
      rippleColor: baselineOnly
        ? "rgba(227,160,8,0.3)"
        : "rgba(22,119,255,0.3)",
      rippleRadius: markersOnly ? 0 : 8,
      animation: live && !lineOnly && !markersOnly && !baselineOnly,
      animationDuration: 1000,
    },
  };
}

export function buildChartStyles(
  labels: TipLabels,
  resolution = "D",
  opts?: {
    liveSession?: boolean;
    /** Hide axis line that sits on the panel split. */
    flushEdge?: boolean;
    /** Hide OHLC tip (e.g. while exporting a PNG). */
    hideCandleTooltip?: boolean;
    /** Explicit product chart type; falls back to resolution default. */
    chartType?: ChartCandleType;
    /** No left drawing strip — shrink tip offset (multi-chart). */
    noDrawingStrip?: boolean;
    /** Corporate-action detail for the hovered bar (added as a tip row). */
    corporateDetailFor?: (timestampMs: number) => string | null;
    axis?: ChartAxisChromeOpts;
  },
) {
  const c = readThemeColors();
  const flushEdge = Boolean(opts?.flushEdge);
  const axis = opts?.axis;
  const showLastLine = axis?.showLastPriceLine !== false;
  const showLastLabel = axis?.showLastPriceLabel !== false;
  const showYTickLabels = axis?.showYAxisTickLabels !== false;
  const showIndicatorLast = axis?.showIndicatorLastValue !== false;
  const yBorder =
    axis?.yAxisBorderColor && axis.yAxisBorderColor.length > 0
      ? axis.yAxisBorderColor
      : c.border;
  const crossColor =
    axis?.crosshairColor && axis.crosshairColor.length > 0
      ? axis.crosshairColor
      : c.muted;
  const crossSize =
    typeof axis?.crosshairSize === "number" && axis.crosshairSize > 0
      ? axis.crosshairSize
      : 1;
  const crossStyle = axis?.crosshairStyle === "dashed" ? "dashed" : "solid";
  // Always use a dark glass tip + light text. Do NOT bind tipLabel/tipValue to
  // theme `--foreground` / `--muted`: in light mode those are near-black and
  // vanish on this rect (looks like empty OHLC values).
  const tipBg = "rgba(12, 18, 28, 0.94)";
  const tipBorder = "rgba(148, 163, 184, 0.28)";
  const tipLabel = "#94a3b8";
  const tipValue = "#f1f5f9";
  /** Match X-axis corporate coin — accent the value only, not the whole row. */
  const tipCorp = "#e3a008";
  const narrow =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 767px)").matches;
  // HTML overlays sit above the canvas tooltip — keep rect clear of them.
  // Left: drawing strip (~44px) + padding.
  // Right: KC already subtracts inside y-axis width when positioning the fixed
  // rect; keep only a small gutter so the tip sits near the price rail (not
  // mid-pane). Large offsetRight + inside axis made the gap look huge.
  const tipOffsetLeft = opts?.noDrawingStrip ? (narrow ? 8 : 12) : narrow ? 48 : 52;
  const tipOffsetRight = narrow ? 4 : 8;
  const tipOffsetTop = 8;
  // Area tip pulse only while the venue is in regular session (crypto = always).
  const live = Boolean(opts?.liveSession);
  const resolvedType =
    opts?.chartType ?? resolveCandleType({}, resolution);
  // No native column type — solid body with invisible wicks.
  const columnOnly = resolvedType === "column";
  // High-low: wick only (transparent body / border).
  const highLowOnly = resolvedType === "high_low";
  const wickColor = columnOnly ? "rgba(0,0,0,0)" : undefined;
  const bodyColor = highLowOnly ? "rgba(0,0,0,0)" : undefined;
  /** Pad CJK labels to a fixed column so value never crowds short keys. */
  const tipTitle = (label: string) => {
    const chars = Array.from(label);
    const cols = 4;
    if (chars.length >= cols) return label;
    return `${label}${"\u3000".repeat(cols - chars.length)}`;
  };

  const tipLegend = (
    title: string,
    value: string,
  ): {
    title: { text: string; color: string };
    value: { text: string; color: string };
  } => ({
    title: { text: tipTitle(title), color: tipLabel },
    value: { text: value, color: tipValue },
  });

  return {
    grid: {
      horizontal: { color: c.grid },
      vertical: { color: c.grid },
    },
    candle: {
      type: toKlineCandleType(resolvedType),
      bar: {
        upColor: bodyColor ?? c.up,
        downColor: bodyColor ?? c.down,
        noChangeColor: bodyColor ?? c.muted,
        upBorderColor: bodyColor ?? c.up,
        downBorderColor: bodyColor ?? c.down,
        noChangeBorderColor: bodyColor ?? c.muted,
        upWickColor: wickColor ?? c.up,
        downWickColor: wickColor ?? c.down,
        noChangeWickColor: wickColor ?? c.muted,
      },
      area: buildAreaCandleStyle(resolvedType, { live, fg: c.fg }),
      priceMark: {
        high: {
          show: !narrow,
          color: c.muted,
          textSize: 10,
        },
        low: {
          show: !narrow,
          color: c.muted,
          textSize: 10,
        },
        last: {
          show: showLastLine || showLastLabel,
          upColor: c.up,
          downColor: c.down,
          noChangeColor: c.muted,
          line: { show: showLastLine },
          text: {
            show: showLastLabel,
            // Compact badge so axis auto-width / inside overlay stays tight.
            paddingLeft: 4,
            paddingRight: 4,
            paddingTop: flushEdge ? 2 : 4,
            paddingBottom: flushEdge ? 2 : 4,
            size: flushEdge ? 11 : 12,
          },
        },
      },
      tooltip: {
        showRule: opts?.hideCandleTooltip ? "none" : "always",
        showType: "rect",
        offsetLeft: tipOffsetLeft,
        offsetTop: tipOffsetTop,
        offsetRight: tipOffsetRight,
        offsetBottom: 6,
        rect: {
          position: "fixed",
          paddingLeft: 6,
          paddingRight: 6,
          paddingTop: 4,
          paddingBottom: 4,
          offsetLeft: 0,
          offsetTop: 0,
          offsetRight: 0,
          offsetBottom: 0,
          borderRadius: 0,
          borderSize: 1,
          borderColor: tipBorder,
          color: tipBg,
        },
        title: {
          show: true,
          size: narrow ? 11 : 12,
          color: tipLabel,
          marginLeft: 0,
          marginTop: 1,
          marginRight: 8,
          marginBottom: 1,
        },
        legend: {
          size: narrow ? 10 : 11,
          color: tipValue,
          marginLeft: 0,
          marginTop: 1,
          marginRight: 0,
          marginBottom: 1,
          template: (data: { current?: { timestamp?: number } }) => {
            const rows = [
              tipLegend(`${labels.time}`, "{time}"),
              tipLegend(`${labels.open}`, "{open}"),
              tipLegend(`${labels.high}`, "{high}"),
              tipLegend(`${labels.low}`, "{low}"),
              tipLegend(`${labels.close}`, "{close}"),
              tipLegend(`${labels.volume}`, "{volume}"),
            ];
            const ts = data?.current?.timestamp;
            const detail =
              typeof ts === "number" ? opts?.corporateDetailFor?.(ts) : null;
            if (detail) {
              // Label stays muted like OHLC keys; only the detail uses coin gold.
              rows.push({
                title: {
                  text: tipTitle(labels.corporateAction),
                  color: tipLabel,
                },
                value: { text: detail, color: tipCorp },
              });
            }
            return rows;
          },
        },
        text: { color: tipValue },
      },
    },
    indicator: {
      lastValueMark: {
        show: showIndicatorLast,
      },
      tooltip: {
        showRule: narrow ? "follow_cross" : "always",
        showType: "standard",
        offsetLeft: tipOffsetLeft,
        offsetTop: 2,
        offsetRight: tipOffsetRight,
        title: {
          show: true,
          size: narrow ? 10 : 11,
          color: tipLabel,
          marginLeft: 4,
          marginTop: 1,
          marginRight: 4,
          marginBottom: 1,
        },
        legend: {
          size: narrow ? 10 : 11,
          color: tipValue,
          marginLeft: 4,
          marginTop: 1,
          marginRight: 4,
          marginBottom: 1,
        },
        text: { color: tipValue },
      },
    },
    xAxis: {
      axisLine: {
        show: !flushEdge,
        color: c.border,
        size: flushEdge ? 0 : 1,
      },
      tickLine: { color: c.border },
      // Same tick size as yAxis (klinecharts default 12; keep explicit so they stay locked).
      tickText: { color: c.muted, size: 12 },
    },
    yAxis: {
      // Right y-axis spine sits on the chart|rail split — hide it when the
      // workbench draws its own hairline, or the seam reads as a double line.
      axisLine: {
        show: !flushEdge,
        color: flushEdge ? "transparent" : yBorder,
        size: flushEdge ? 0 : 1,
      },
      tickLine: {
        show: !flushEdge,
        color: flushEdge ? c.border : yBorder,
        length: flushEdge ? 0 : 3,
      },
      tickText: {
        show: showYTickLabels,
        color: c.muted,
        // With inside:true (see applyChartYAxisOverride):
        // - right axis → gap from rail via marginEnd
        // - left axis  → gap from left edge via marginStart
        // Keep both sides the same breathing room.
        marginEnd: flushEdge ? 6 : 4,
        marginStart: flushEdge ? 6 : 4,
        size: 12,
      },
    },
    crosshair: {
      horizontal: {
        line: {
          color: crossColor,
          size: crossSize,
          style: crossStyle,
          dashedValue: [4, 3],
        },
        text: { backgroundColor: c.border, color: c.fg },
      },
      vertical: {
        line: {
          color: crossColor,
          size: crossSize,
          style: crossStyle,
          dashedValue: [4, 3],
        },
        text: { backgroundColor: c.border, color: c.fg },
      },
    },
    // Selected drawing axis chips (price/time). Keep ink on plate high-contrast;
    // per-overlay patches set plate = stroke color via buildOverlayStylePatch.
    overlay: {
      text: {
        color: "#FFFFFF",
        backgroundColor: "#1D4ED8",
        borderColor: "#1D4ED8",
      },
    },
    separator: {
      color: c.border,
    },
  };
}

export function periodFromResolution(resolution: string) {
  if (resolution === "Y") return { type: "year" as const, span: 1 };
  if (resolution === "Q") return { type: "month" as const, span: 3 };
  if (resolution === "M") return { type: "month" as const, span: 1 };
  if (resolution === "W") return { type: "week" as const, span: 1 };
  if (resolution === "5") return { type: "minute" as const, span: 5 };
  if (resolution === "T" || resolution === "1") {
    return { type: "minute" as const, span: 1 };
  }
  return { type: "day" as const, span: 1 };
}

/** Passed into klinecharts `init({ layout })` — v10 has no setLayoutOptions. */
export const FILL_PARENT_CHART_LAYOUT = {
  yAxis: { gap: { top: 0.02, bottom: 0.08 } },
} as const;

/**
 * Workbench charts: reinforce y-axis gap. Right inset for series/MA vs the
 * inside tick strip is applied in `applyChartYAxisOverride` (not zeroed here).
 */
export function applyFillParentChartLayout(
  chart: {
    overrideYAxis?: (yAxis: {
      gap?: { top: number; bottom: number };
      reverse?: boolean;
    }) => void;
  },
  reverse = false,
) {
  chart.overrideYAxis?.({
    ...FILL_PARENT_CHART_LAYOUT.yAxis,
    reverse,
  });
}

export function candleChartShellClass(
  fullscreen: boolean,
  fillParent: boolean,
): string {
  if (fullscreen) {
    return "relative flex h-screen flex-col overflow-hidden rounded-none border-0 bg-[var(--panel)]";
  }
  // fillParent sits beside the workbench resizer — no shell border or the
  // right edge doubles with the 1px hairline divider.
  // H5: keep a real min-height — pure h-full/flex-1 collapses to 0 when the
  // parent height chain is still unresolved (blank chart + axis-only strip).
  if (fillParent) {
    return "relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-[var(--panel)] max-lg:min-h-[240px]";
  }
  return "relative overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--panel)]";
}

export function candleChartPlotClass(
  fullscreen: boolean,
  fillParent: boolean,
): string {
  const base = "kc-plot";
  return fullscreen || fillParent
    ? `${base} min-h-0 w-full flex-1`
    : `${base} h-[360px] w-full sm:h-[520px] lg:h-[620px]`;
}
