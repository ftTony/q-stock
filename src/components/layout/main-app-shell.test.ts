import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  isDesktop: false,
  pathname: "/symbol/stock/NVDA",
}));

vi.mock("next-intl", () => ({
  useLocale: () => "zh-CN",
  useTranslations: () => (key: string) => key,
  useMessages: () => ({}),
}));

vi.mock("@/i18n/routing", () => ({
  usePathname: () => state.pathname,
}));

vi.mock("@/i18n/config", () => ({
  localizedPath: (_locale: string, path: string) => path,
}));

vi.mock("@/hooks/use-min-width", () => ({
  LG_MIN: 1024,
  useMinWidth: () => state.isDesktop,
}));

vi.mock("@/components/layout/app-sidebar", () => ({
  AppSidebar: () => null,
  SIDEBAR_WIDTH_COLLAPSED: 48,
}));

vi.mock("@/components/layout/topbar-actions", () => ({
  TopBarActions: () => null,
}));

vi.mock("@/components/layout/global-symbol-search", () => ({
  GlobalSymbolSearch: () => "SEARCH",
}));

vi.mock("@/components/layout/app-status-footer", () => ({
  AppStatusFooter: ({
    hideIndicesOnMobile = false,
    hideOnMobile = false,
  }: {
    hideIndicesOnMobile?: boolean;
    hideOnMobile?: boolean;
  }) =>
    !state.isDesktop && (hideIndicesOnMobile || hideOnMobile)
      ? ""
      : "FOOTER_INDEX",
}));

vi.mock("@/components/layout/topbar-index-ticker", () => ({
  TopbarIndexTicker: () => "TOP_INDEX",
}));

vi.mock("@/components/layout/mobile-app-tab-bar", () => ({
  MobileAppTabBar: () => null,
}));

vi.mock("@/components/layout/mobile-market-credentials-button", () => ({
  MobileMarketCredentialsButton: () => "MARKET_CREDS_BUTTON",
}));

vi.mock("@/components/layout/mobile-login-state-button", () => ({
  MobileLoginStateButton: () => "LOGIN_STATE",
}));

vi.mock("@/components/settings/market-credentials-prompt", () => ({
  MarketCredentialsPrompt: () => null,
}));

vi.mock("@/components/settings/settings-modal-host", () => ({
  SettingsModalHost: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("@/components/guide/workbench-guide-host", () => ({
  WorkbenchGuideHost: () => null,
}));

vi.mock("@/components/layout/global-symbol-search-host", () => ({
  GlobalSymbolSearchHost: () => null,
}));

vi.mock("@/components/brand/site-logo", () => ({
  SiteLogo: () => null,
}));

vi.mock("@/components/onboarding/spotlight-tour", () => ({
  SpotlightTour: () => null,
}));

import { MainAppShell } from "./main-app-shell";

function renderShell() {
  return renderToStaticMarkup(
    React.createElement(MainAppShell, null, "PAGE"),
  );
}

describe("MainAppShell symbol index placement", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.stubGlobal("React", React);
    state.isDesktop = false;
    state.pathname = "/symbol/stock/NVDA";
  });

  it("omits the index strip on the mobile symbol page", () => {
    const html = renderShell();

    expect(html).not.toContain("TOP_INDEX");
    expect(html).not.toContain("FOOTER_INDEX");
  });

  it("keeps the desktop symbol index placement in the footer", () => {
    state.isDesktop = true;

    const html = renderShell();

    expect(html).not.toContain("TOP_INDEX");
    expect(html.indexOf("FOOTER_INDEX")).toBeGreaterThan(html.indexOf("<main"));
  });

  it("groups the setup CTA and login state at the header's right edge on mobile", () => {
    state.pathname = "/markets";

    const html = renderShell();

    expect(html.indexOf("TOP_INDEX")).toBeLessThan(
      html.indexOf("MARKET_CREDS_BUTTON"),
    );
    expect(html.indexOf("MARKET_CREDS_BUTTON")).toBeLessThan(
      html.indexOf("LOGIN_STATE"),
    );
    expect(html.indexOf("LOGIN_STATE")).toBeLessThan(html.indexOf("<main"));
    expect(html).not.toContain("FOOTER_INDEX");
  });
});
