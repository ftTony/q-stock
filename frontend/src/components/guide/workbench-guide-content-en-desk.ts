import type { GuideSection } from "@/components/guide/workbench-guide-types";

/** English: freeform desk workspace (/desk). */
export const WORKBENCH_GUIDE_EN_DESK: GuideSection = {
  id: "desk",
  nav: "Desk",
  title: "Desk (/desk): multi-layout watch canvas",
  blocks: [
    {
      type: "p",
      text: "Desk is the desktop freeform multi-panel workspace (sidebar → Desk → `/desk`). Arrange charts, boards, paper trading, and watchlists on one canvas. Layouts persist in this browser only—no cloud sync. Phones show a desktop-only tip; no drag canvas on H5.",
    },
    {
      type: "note",
      text: "Caps (small-host friendly): ≤8 layouts; ≤12 widgets per layout; ≤4 chart widgets. Quotes and paper trading still need your OpenAPI credentials / sign-in from Settings.",
    },
    {
      type: "h3",
      text: "First-time steps",
    },
    {
      type: "ol",
      items: [
        "Open Desk from the desktop sidebar (`/desk`). Narrow viewports show the desktop-only message.",
        "If you have no layout yet: use “Start from template” or the tab “+” and pick Blank / Securities / Multi-symbol / Multi-period.",
        "With a tab active, click “Add component” (brand text) to open the toolbox; pick a category, then a tile.",
        "Drag the widget title bar to move; resize from the corner. Edits auto-save locally; “Save” next to the tabs writes explicitly.",
        "Double-click a tab name to rename. Closing a tab asks for confirmation (optional “Don’t show again”).",
        "Add more layout tabs for other scenes; close unused ones to free the layout cap.",
      ],
    },
    {
      type: "h3",
      text: "Top bar",
    },
    {
      type: "ul",
      items: [
        "Layout tabs switch canvases; “+” opens the template gallery.",
        "Save is a secondary ghost—drags also persist; use Save to confirm a write.",
        "Search matches the global symbol search elsewhere.",
        "Add component opens the toolbox (or the gallery if no layout exists).",
        "Theme / language sit with the account chrome.",
      ],
    },
    {
      type: "h3",
      text: "Supported widgets (by toolbox category)",
    },
    {
      type: "p",
      text: "Items below are implemented and render when added. “Coming soon” tiles are placeholders only.",
    },
    {
      type: "h3",
      text: "Symbol",
    },
    {
      type: "ul",
      items: [
        "Chart — bound-symbol candles (resolution switch); counts toward the chart cap.",
        "Quote — last and key fields.",
        "Times & sales / Order book — depth & ticks (provider permissions apply).",
        "Options / Fundamentals / Funds flow — desk embeds of symbol-page capabilities.",
      ],
    },
    {
      type: "h3",
      text: "Market",
    },
    {
      type: "ul",
      items: [
        "Constituents — index members (start from an index such as SPX).",
        "Quote list — hot board (US / HK / CN).",
        "Market movers — gainers + losers.",
        "Market breadth — up/flat/down sector counts.",
        "Heatmap — industry treemap.",
        "Major indices — three index quotes.",
        "Hot sectors / Sector list — ranked sectors and roster.",
      ],
    },
    {
      type: "h3",
      text: "General",
    },
    {
      type: "ul",
      items: [
        "Watchlist — embedded watchlist panel.",
        "Screener — filter today’s boards by move rules (learning filter, not tips).",
        "Clock — US / HK / CN wall clocks and open/closed (no holiday calendar).",
      ],
    },
    {
      type: "h3",
      text: "Trade (paper)",
    },
    {
      type: "ul",
      items: [
        "Orders today / history / fills stats — view, amend, cancel (signed in; same trade-PIN gate).",
        "Positions — paper positions.",
        "Order ticket — single-symbol paper ticket.",
        "Table order — multi-row symbol/side/type/qty; confirms then submits one-by-one (≤8 rows).",
        "Market depth — book depth under Trade.",
        "Basket trade / Grid trade — visible as coming soon only.",
      ],
    },
    {
      type: "h3",
      text: "Assets · News",
    },
    {
      type: "ul",
      items: [
        "Account assets — paper equity summary.",
        "Asset analysis — allocation / P&L charts (needs positions).",
        "News — symbol-bound headlines.",
      ],
    },
    {
      type: "h3",
      text: "How it sits next to Markets / Symbol",
    },
    {
      type: "ul",
      items: [
        "Markets `/markets` — scan and open a name.",
        "Symbol page — deep single-name loop (plan / paper / review).",
        "Desk `/desk` — multi-widget comparison; not a live OMS and not a substitute for the plan→review loop.",
      ],
    },
    {
      type: "note",
      text: "Widgets lazy-load: the first open of a type may briefly show “…”. Closing a layout removes all of its widget windows—confirm first.",
    },
  ],
};
