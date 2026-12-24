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
  | "profile"
  | "script";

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
    | "tabProfile"
    | "tabScript";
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
  { id: "script", labelKey: "tabScript" },
];

/** Visible stack bottom tabs for the current asset (order = Shift+1…N). */
export function stackBottomTabsForAsset(
  assetType: AssetType,
  isIndex: boolean,
): typeof STACK_BOTTOM_TAB_DEFS {
  /** 成份股仅指数；个股/加密货币不展示。 */
  const withoutConstituentsUnlessIndex = (
    tabs: typeof STACK_BOTTOM_TAB_DEFS,
  ) => tabs.filter((x) => x.id !== "constituents" || isIndex);

  if (assetType === "crypto" || isIndex) {
    return withoutConstituentsUnlessIndex(
      STACK_BOTTOM_TAB_DEFS.filter(
        (x) =>
          x.id === "news" ||
          (isIndex && x.id === "constituents") ||
          (!isIndex && x.id === "trade") ||
          x.id === "ai" ||
          x.id === "comments" ||
          x.id === "script",
      ),
    );
  }
  if (assetType === "cn") {
    return withoutConstituentsUnlessIndex(
      STACK_BOTTOM_TAB_DEFS.filter((x) => x.id !== "derivatives"),
    );
  }
  if (assetType === "hk") {
    return withoutConstituentsUnlessIndex(
      STACK_BOTTOM_TAB_DEFS.filter((x) => x.id !== "press"),
    );
  }
  return withoutConstituentsUnlessIndex(STACK_BOTTOM_TAB_DEFS);
}
