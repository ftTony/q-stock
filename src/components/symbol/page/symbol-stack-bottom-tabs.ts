import type { AssetType } from "@/lib/types";

/** Desktop stack-layout bottom strip tabs. */
export type StackBottomTab =
  | "news"
  | "constituents"
  | "press"
  | "trade"
  | "ai"
  | "comments"
  | "derivatives"
  | "earnings"
  | "profile";

export const STACK_BOTTOM_TAB_DEFS: {
  id: StackBottomTab;
  labelKey:
    | "tabNews"
    | "tabConstituents"
    | "tabPress"
    | "tabTrade"
    | "tabAi"
    | "tabComments"
    | "tabDerivatives"
    | "tabEarnings"
    | "tabProfile";
}[] = [
  { id: "news", labelKey: "tabNews" },
  { id: "constituents", labelKey: "tabConstituents" },
  { id: "press", labelKey: "tabPress" },
  { id: "trade", labelKey: "tabTrade" },
  { id: "ai", labelKey: "tabAi" },
  { id: "comments", labelKey: "tabComments" },
  { id: "derivatives", labelKey: "tabDerivatives" },
  { id: "earnings", labelKey: "tabEarnings" },
  { id: "profile", labelKey: "tabProfile" },
];

/** Visible stack bottom tabs for the current asset (order = Shift+1…N). */
export function stackBottomTabsForAsset(
  assetType: AssetType,
  isIndex: boolean,
): typeof STACK_BOTTOM_TAB_DEFS {
  if (assetType === "crypto" || isIndex) {
    return STACK_BOTTOM_TAB_DEFS.filter(
      (x) =>
        x.id === "news" ||
        (isIndex && x.id === "constituents") ||
        (!isIndex && x.id === "trade") ||
        x.id === "ai" ||
        x.id === "comments",
    );
  }
  if (assetType === "cn") {
    return STACK_BOTTOM_TAB_DEFS.filter((x) => x.id !== "derivatives");
  }
  if (assetType === "hk") {
    return STACK_BOTTOM_TAB_DEFS.filter((x) => x.id !== "press");
  }
  return STACK_BOTTOM_TAB_DEFS;
}
