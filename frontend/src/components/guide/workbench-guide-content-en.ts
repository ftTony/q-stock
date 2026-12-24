import { WORKBENCH_GUIDE_EN_DESK } from "@/components/guide/workbench-guide-content-en-desk";
import { WORKBENCH_GUIDE_EN_SYMBOL } from "@/components/guide/workbench-guide-content-en-symbol";
import type { WorkbenchGuideCopy } from "@/components/guide/workbench-guide-types";

/** English workbench handbook (full + figures). */
export const WORKBENCH_GUIDE_EN: WorkbenchGuideCopy = {
  title: "Workbench guide",
  subtitle:
    "Learning research terminal: watch → analyze → paper → review. Modules below with layout diagrams.",
  close: "Close",
  sections: [
    {
      id: "overview",
      nav: "Overview",
      title: "The main path",
      blocks: [
        {
          type: "p",
          text: "Q-Stock is a learning research terminal—not a brokerage pad or tip sheet. Default loop: rules → paper practice → review.",
        },
        {
          type: "figure",
          figure: "loop",
          caption: "Loop: Markets → Analysis/symbol → Portfolio paper → Review",
        },
        {
          type: "ol",
          items: [
            "Markets: pick one symbol worth tracking.",
            "Symbol workbench: quote + chart; write a short plan on the right.",
            "Portfolio: paper a fill; set alerts for key prices.",
            "Review: compare fills to the plan—discipline only.",
            "Rule lab: turn ideas into checkable templates when ready.",
            "Need multi-panel comparison? Use desktop Desk to drag widgets into a layout (see the Desk chapter).",
          ],
        },
        {
          type: "note",
          text: "Quotes and tools are for learning only—not investment advice. No account opening, funding, or live matching.",
        },
      ],
    },
    {
      id: "shell",
      nav: "Shell",
      title: "Sidebar, top bar, status",
      blocks: [
        {
          type: "figure",
          figure: "shell",
          caption: "Desktop shell: left nav · top search/indices/account · main · session footer",
        },
        {
          type: "ul",
          items: [
            "Left: Home, Markets, Desk (desktop drag canvas `/desk`; phones tip only), Analysis, Portfolio, Review, Rule lab; footer = handbook / suggestions / settings.",
            "Top: global search, message bell (price alerts | paper place/fill/reject), index ticker, account & credential prompts.",
            "Footer: session summary. Mobile tab bar hides on the immersive symbol page.",
          ],
        },
      ],
    },
    {
      id: "markets",
      nav: "Markets",
      title: "Markets: scan, don’t drown",
      blocks: [
        {
          type: "figure",
          figure: "markets",
          caption: "Markets: boards up top; list rows open the symbol workbench",
        },
        {
          type: "ul",
          items: [
            "Discovery via indices, boards, popular lists—not a full quote portal clone.",
            "Lists are capped/cached; deep fundamentals live on the symbol page.",
            "Empty/stale: check market credentials in Settings.",
          ],
        },
      ],
    },
    WORKBENCH_GUIDE_EN_DESK,
    {
      id: "analysis",
      nav: "Analysis",
      title: "Analysis: pick and compare",
      blocks: [
        {
          type: "p",
          text: "Workspace before the symbol page—search, recents, compare boards. Charting, plans, and docks live in the symbol workbench.",
        },
        {
          type: "ul",
          items: [
            "Search jumps to symbols.",
            "Recents return to what you track.",
            "Compare boards look across a theme, not one price story.",
          ],
        },
      ],
    },
    WORKBENCH_GUIDE_EN_SYMBOL,
    {
      id: "portfolio",
      nav: "Portfolio",
      title: "Portfolio: lists, alerts, paper",
      blocks: [
        {
          type: "figure",
          figure: "portfolio",
          caption: "Portfolio hubs watchlist, alerts, paper holdings, and review entry",
        },
        {
          type: "ul",
          items: [
            "Watchlist and alerts management.",
            "Paper practice under rules (learning only).",
            "Shortcuts into analysis, settings, and review.",
          ],
        },
      ],
    },
    {
      id: "review",
      nav: "Review",
      title: "Review: facts before narrative",
      blocks: [
        {
          type: "figure",
          figure: "review",
          caption: "Order: fills first → compare to plan → then notes (AI after facts)",
        },
        {
          type: "ol",
          items: [
            "Filter by period/tags.",
            "Compare plan vs fills for rule breaks.",
            "Notes capture discipline—not post-hoc price stories.",
          ],
        },
      ],
    },
    {
      id: "strategies",
      nav: "Rule lab",
      title: "Rule lab: templates for learning",
      blocks: [
        {
          type: "p",
          text: "Checkable templates and light experiments—not a quant IDE, no return promise.",
        },
        {
          type: "ul",
          items: [
            "Copy templates into Mine and edit.",
            "Sign in for your rules/history.",
            "Read the on-page disclaimer.",
          ],
        },
      ],
    },
    {
      id: "settings",
      nav: "Settings",
      title: "Settings, credentials, suggestions",
      blocks: [
        {
          type: "ul",
          items: [
            "General, trading/notifications, market OpenAPI credentials, account.",
            "Suggestions (sidebar lightbulb) vs About (legal/product)—this handbook is separate.",
          ],
        },
      ],
    },
    {
      id: "discipline",
      nav: "Non-goals",
      title: "What we skip on purpose",
      blocks: [
        {
          type: "ul",
          items: [
            "Tips, prediction labels, mood diagnosis.",
            "Default Level-2 terminal chrome.",
            "AI as auto-trader or profit guarantee.",
            "Endless multi-symbol tab sprawl.",
          ],
        },
      ],
    },
  ],
};
