export type WorkbenchGuideSectionId =
  | "overview"
  | "shell"
  | "markets"
  | "desk"
  | "analysis"
  | "symbol"
  | "portfolio"
  | "review"
  | "strategies"
  | "settings"
  | "discipline";

export type GuideFigureId =
  | "loop"
  | "shell"
  | "markets"
  | "symbol-layout"
  | "quote-bar"
  | "chart"
  | "watchlist"
  | "side-rail"
  | "portfolio"
  | "review";

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "note"; text: string }
  | { type: "ol"; items: string[] }
  | { type: "figure"; figure: GuideFigureId; caption: string };

export type GuideSection = {
  id: WorkbenchGuideSectionId;
  nav: string;
  title: string;
  blocks: GuideBlock[];
};

export type WorkbenchGuideCopy = {
  title: string;
  subtitle: string;
  close: string;
  sections: GuideSection[];
};

export const WORKBENCH_GUIDE_SECTION_IDS: WorkbenchGuideSectionId[] = [
  "overview",
  "shell",
  "markets",
  "desk",
  "analysis",
  "symbol",
  "portfolio",
  "review",
  "strategies",
  "settings",
  "discipline",
];
