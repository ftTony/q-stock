import type { GuideSection } from "@/components/guide/workbench-guide-types";

/** Symbol workbench chapter (longest, most figures). */
export const WORKBENCH_GUIDE_EN_SYMBOL: GuideSection = {
  id: "symbol",
  nav: "Symbol",
  title: "Symbol workbench: the main desk",
  blocks: [
    {
      type: "p",
      text: "Opening a stock or index enters the symbol workbench—watch → plan → tools → back to the plan. Desktop is a dense terminal; mobile stacks vertically and defers heavy modules for first paint.",
    },
    {
      type: "figure",
      figure: "symbol-layout",
      caption:
        "Desktop layout: watchlist (W) · quote bar · chart · below-chart depth · plan rail (\\) · icon dock (trade / news / comments / AI)",
    },
    {
      type: "h3",
      text: "Suggested first pass",
    },
    {
      type: "ol",
      items: [
        "Read the quote bar: last, change, session (pre/post for US when available).",
        "Scan daily structure and volume before stacking indicators.",
        "Open the plan rail; write why you care, what price matters, when you walk away.",
        "Open news or AI only after you have a view; paper trade from Portfolio when practicing.",
        "Set a price alert, then leave—avoid impulse staring.",
      ],
    },
    {
      type: "h3",
      text: "Quote bar & Tutorial",
    },
    {
      type: "figure",
      figure: "quote-bar",
      caption: "Quote bar: symbol & last on the left, summary in the middle, Tutorial / plan / trade / alert on the right",
    },
    {
      type: "ul",
      items: [
        "Fields: last, change, volume/turnover, bid/ask, range, 52-week, mkt cap, PE, etc. (by symbol & feed).",
        "US names may show pre/post/overnight; otherwise an unavailable hint.",
        "Tutorial: opens the learning center. The Tutorial tab holds illustrated lessons (drawing, indicators, AI, options chain, options calculator) with progress and Try-it jumps; the About tab keeps page copy, sessions and the shortcuts teaser.",
        "Watchlist add places the symbol in the left strip for rotation.",
        "Alerts: trigger price + frequency (once / daily / always) for discipline, not chase.",
      ],
    },
    {
      type: "h3",
      text: "Chart, indicators, drawings",
    },
    {
      type: "figure",
      figure: "chart",
      caption: "Chart toolbar: interval, indicators, drawings, fullscreen; clear drawings when done",
    },
    {
      type: "ul",
      items: [
        "Intervals: day / week / month / … Prefer style-only switches when possible.",
        "Indicators: add for a question; don’t bury the main path.",
        "Drawings: pan, segment, ray, line, H/V, parallels, Fib, price, brush; clear resets.",
        "Fullscreen for focused structure reading.",
        "Layout settings toggle modules (news, watchlist default, …) and persist.",
      ],
    },
    {
      type: "note",
      text: "The chart is for facts first—structure and volume—before narratives from news or AI.",
    },
    {
      type: "h3",
      text: "Watchlist strip",
    },
    {
      type: "figure",
      figure: "watchlist",
      caption: "Watchlist may start collapsed; W toggles. Click a row to switch symbols",
    },
    {
      type: "ul",
      items: [
        "Collapsed by default so the chart stays primary.",
        "Desktop shortcut W (no keyboard shortcuts on mobile).",
        "Typical columns: name, last, change %.",
        "After switching, glance at the plan rail again.",
      ],
    },
    {
      type: "h3",
      text: "Plan rail & icon dock",
    },
    {
      type: "figure",
      figure: "side-rail",
      caption: "Plan rail toggles with \\; icon dock opens trade, news, comments, AI drawers",
    },
    {
      type: "ul",
      items: [
        "Plan rail: plan-before-action; collapse with backslash (\\).",
        "Trade drawer: paper/trade UI (sign-in); not live brokerage matching.",
        "News & filings: public context next to moves—not a headline trigger.",
        "Comments when the module is enabled.",
        "AI desk: chart read + Q&A with quote/news/fundamentals context; quota + history. Form your view first; use AI to check, not decide.",
      ],
    },
    {
      type: "h3",
      text: "Below the chart",
    },
    {
      type: "ul",
      items: [
        "Overview / fundamentals / earnings-style tabs (profile, officers, statements, calendar).",
        "Some tables need Longbridge/Futu OpenAPI or third-party entitlements.",
        "Options chain when symbol + permissions allow.",
        "Index constituents with column controls and load-more.",
      ],
    },
    {
      type: "h3",
      text: "Desktop shortcuts",
    },
    {
      type: "ul",
      items: [
        "W: watchlist strip.",
        "\\: plan/tool rail.",
        "Ctrl+K: global search (effective keymap wins).",
        "Shift+/: full shortcut list; the About tab in the tutorial drawer also links a teaser.",
      ],
    },
    {
      type: "note",
      text: "Mobile has no shortcuts; heavy modules mount on demand. If a dock is missing, check layout settings.",
    },
  ],
};
