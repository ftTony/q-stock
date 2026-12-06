"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/routing";
import { localizedPath } from "@/i18n/config";
import {
  AppSidebar,
  SIDEBAR_WIDTH_COLLAPSED,
} from "@/components/layout/app-sidebar";
import { TopBarActions } from "@/components/layout/topbar-actions";
import { GlobalSymbolSearch } from "@/components/layout/global-symbol-search";
import { TopbarIndexTicker } from "@/components/layout/topbar-index-ticker";
import { AppStatusFooter } from "@/components/layout/app-status-footer";
import { MobileAppTabBar } from "@/components/layout/mobile-app-tab-bar";
import { MobileMarketCredentialsButton } from "@/components/layout/mobile-market-credentials-button";
import { MobileLoginStateButton } from "@/components/layout/mobile-login-state-button";
import { MarketCredentialsPrompt } from "@/components/settings/market-credentials-prompt";
import { SettingsModalHost } from "@/components/settings/settings-modal-host";
import { WorkbenchGuideHost } from "@/components/guide/workbench-guide-host";
import { GlobalSymbolSearchHost } from "@/components/layout/global-symbol-search-host";
import { NetworkStatusBannerHost } from "@/components/layout/network-status-banner-host";
import { SiteLogo } from "@/components/brand/site-logo";
import { SpotlightTour } from "@/components/onboarding/spotlight-tour";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { SHELL_PATH_GUIDE_LAZY_NAMESPACES } from "@/i18n/client-messages";
import { LG_MIN, useMinWidth } from "@/hooks/use-min-width";

/**
 * Mobile: logo + index + account chrome on top; main tabs on bottom.
 * Desktop: left sidebar nav; top bar keeps index + account chrome.
 * H5 tab-bar changes must not alter desktop sidebar / gutters.
 */
export function MainAppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const homeHref = localizedPath(locale, "/");
  const isDesktop = useMinWidth(LG_MIN);

  const isMarkets = pathname === "/markets" || pathname.startsWith("/markets/");
  const isSymbol = pathname.startsWith("/symbol");
  const isStrategies = pathname.startsWith("/strategies");
  const isAnalysis = pathname.startsWith("/analysis");
  const isDesk = pathname.startsWith("/desk");
  /**
   * No document scroll: shell fills the viewport; only the middle scrolls.
   * - Desktop: all app routes
   * - H5: symbol + analysis only (desk is tip; other pages keep page scroll)
   */
  const isViewportLock =
    isDesktop || isSymbol || isAnalysis;
  /** Pages whose main rail owns flex height (inner scroll or fill). */
  const isFluidMain =
    isMarkets ||
    pathname.startsWith("/watchlist") ||
    pathname.startsWith("/review") ||
    pathname.startsWith("/portfolio") ||
    isStrategies ||
    isAnalysis ||
    isDesk ||
    pathname.startsWith("/symbol") ||
    pathname.startsWith("/multi-chart") ||
    pathname.startsWith("/alerts") ||
    pathname.startsWith("/mine") ||
    pathname.startsWith("/settings");
  const mainRailClass = isFluidMain
    ? isSymbol || isDesk
      ? "w-full px-0"
      : isStrategies
        ? "w-full px-0 lg:px-3"
        : "w-full px-0 lg:px-4 xl:px-6"
    : "mx-auto w-full max-w-6xl px-4 sm:px-6";
  /** Topbar gutters must match main rail so search left-aligns with page titles. */
  const topbarGutterClass = isSymbol
    ? "px-1.5 sm:px-2"
    : isFluidMain
      ? isStrategies
        ? "px-3 lg:px-3"
        : "px-3 lg:px-4 xl:px-6"
      : "px-3 sm:px-5 lg:px-6";
  const sidebarWidth = SIDEBAR_WIDTH_COLLAPSED;

  // H5 tab bar only — never on desktop web; never on symbol (height).
  const showMobileTabBar = !isDesktop && !isSymbol;
  const showMobileIndices = !isDesktop && !isSymbol;
  // Keep the full H5 symbol chrome hidden; its quote page does not need indices.
  const hideH5SymbolChrome = isSymbol && !isDesktop;
  /**
   * Desk owns a dense tab+tools strip (like symbol workbench topbar).
   * Hiding the sparse shell header on desktop avoids a second empty row.
   */
  const hideDeskDesktopChrome = isDesk && isDesktop;

  /** Inner surfaces that own scroll (do not also scroll <main>). */
  const mainOwnsNoScroll =
    isSymbol || isDesk || isAnalysis || isStrategies;

  const shellClass = isViewportLock
    ? isSymbol
      ? "wb-shell flex h-dvh max-h-dvh w-full overflow-hidden bg-[var(--symbol-shell-bg)] lg:flex"
      : "wb-shell flex h-dvh max-h-dvh w-full overflow-hidden lg:flex"
    : "wb-shell min-h-dvh w-full lg:flex";

  const columnClass = isViewportLock
    ? isSymbol
      ? "flex h-dvh min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--symbol-shell-bg)]"
      : "flex h-dvh min-h-0 min-w-0 w-full max-w-full flex-1 flex-col overflow-hidden bg-[var(--background)]"
    : "flex min-h-dvh min-w-0 flex-1 flex-col bg-[var(--background)]";

  let mainClass: string;
  if (isSymbol) {
    mainClass = isDesktop
      ? "flex min-h-0 flex-1 flex-col overflow-hidden"
      : "flex min-h-0 flex-1 flex-col overflow-hidden pb-[env(safe-area-inset-bottom,0px)]";
  } else if (isViewportLock && mainOwnsNoScroll) {
    // Desk / analysis / strategies: child fills and scrolls inside.
    mainClass = isDesk
      ? "flex min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-hidden py-0"
      : "flex min-h-0 flex-1 flex-col overflow-hidden py-0 pb-28 lg:pb-2 lg:pt-3";
  } else if (isViewportLock) {
    // Desktop markets / watchlist / … — only <main> scrolls; header/footer fixed full-bleed.
    mainClass =
      "qt-scroll min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain py-0 pb-28 lg:py-5 lg:pb-2";
  } else if (isFluidMain) {
    // H5 page scroll
    mainClass = `min-w-0 flex-1 flex-col overflow-x-clip pb-28 lg:pb-2 ${
      isStrategies ? "py-0 lg:py-3" : "py-0 lg:py-5"
    }`;
  } else {
    mainClass = "min-w-0 flex-1 overflow-x-clip py-5 pb-28 sm:py-6 lg:pb-2";
  }

  return (
    <SettingsModalHost>
      <WorkbenchGuideHost />
      <GlobalSymbolSearchHost />
      {isSymbol ? null : (
        <LazyMergeMessages namespaces={SHELL_PATH_GUIDE_LAZY_NAMESPACES}>
          <SpotlightTour forceShow={false} />
        </LazyMergeMessages>
      )}
      <div
        className={shellClass}
        data-page={
          isSymbol ? "symbol" : isDesk ? "desk" : isAnalysis ? "analysis" : "app"
        }
        data-viewport-lock={isViewportLock ? "true" : undefined}
        style={{ ["--sidebar-w" as string]: `${sidebarWidth}px` }}
      >
        <div
          className="hidden shrink-0 lg:flex lg:h-dvh lg:self-stretch"
          style={{ width: sidebarWidth }}
        >
          <AppSidebar />
        </div>

        <div className={columnClass}>
          <NetworkStatusBannerHost />
          {/*
            Symbol desktop: topbar lives beside 自选 in SymbolWorkbenchTopbar.
            H5 symbol drops this full header. Desk desktop uses DeskTabBar.
          */}
          {hideH5SymbolChrome || hideDeskDesktopChrome ? null : (
            <header
              className={`z-40 box-border flex h-[var(--wb-topbar-h,40px)] w-full shrink-0 items-center border-b border-[var(--border)] ${
                isSymbol
                  ? "bg-[var(--symbol-shell-bg)] lg:hidden"
                  : "bg-[var(--panel)]"
              } ${isViewportLock ? "" : "sticky top-0"}`}
            >
              <div
                className={`flex h-full min-h-0 w-full min-w-0 items-center gap-1.5 sm:gap-3 ${topbarGutterClass}`}
              >
                <a
                  href={homeHref}
                  className="relative z-10 flex shrink-0 items-center lg:hidden"
                  aria-label={t("markets")}
                >
                  <SiteLogo height={24} variant="compact" />
                </a>
                {showMobileIndices ? (
                  <>
                    <div className="z-10 flex min-w-0 flex-1 items-center overflow-hidden lg:hidden">
                      <TopbarIndexTicker dense />
                    </div>
                    <div className="z-10 ml-auto flex shrink-0 items-center gap-1.5 lg:hidden">
                      <MobileMarketCredentialsButton />
                      <MobileLoginStateButton />
                    </div>
                  </>
                ) : null}
                <div className="relative z-10 hidden min-w-0 flex-1 overflow-hidden lg:block">
                  <MarketCredentialsPrompt inline />
                </div>
                <div className="z-10 hidden min-w-0 shrink-0 items-center gap-1.5 bg-[var(--panel)] pl-1 lg:flex">
                  <GlobalSymbolSearch />
                  <TopBarActions
                    showMarketStatus={false}
                    showTheme
                    showLanguage
                  />
                </div>
              </div>
            </header>
          )}

          <main className={mainClass}>
            <div
              className={
                isSymbol || isFluidMain
                  ? `${mainRailClass} flex min-h-0 min-w-0 flex-1 flex-col`
                  : `${mainRailClass} min-w-0`
              }
            >
              {children}
            </div>
          </main>

          <AppStatusFooter
            withMobileTabOffset={showMobileTabBar}
            hideIndicesOnMobile
            hideOnMobile
            deferSecondary={isSymbol}
          />

          {showMobileTabBar ? <MobileAppTabBar /> : null}
        </div>
      </div>
    </SettingsModalHost>
  );
}
