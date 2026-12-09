"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/routing";
import { localizedPath } from "@/i18n/config";
import { SiteLogo } from "@/components/brand/site-logo";
import { IconSettingsGear } from "@/components/symbol/watchlist/watchlist-toggle-icons";
import {
  prefetchSettingsModal,
  prefetchWorkbenchGuideModal,
} from "@/components/layout/shell-ui-prefetch";
import { useSettingsModalOptional } from "@/components/settings/settings-modal-context";
import { NavIconTooltip } from "@/components/ui/nav-icon-tooltip";
import { useWorkbenchGuideStore } from "@/stores/workbench-guide-store";

/** Icon-rail width (product chrome — always compact). */
export const SIDEBAR_WIDTH_EXPANDED = 56;
export const SIDEBAR_WIDTH_COLLAPSED = 56;

function IconHome({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" />
    </svg>
  );
}

function IconGrid({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconChart({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 19V5" strokeLinecap="round" />
      <path d="M4 19h16" strokeLinecap="round" />
      <path d="M8 15l3.2-4 2.8 2.2L18 8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconBag({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 8h16v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8z" />
      <path d="M8 8V6.5A1.5 1.5 0 0 1 9.5 5h5A1.5 1.5 0 0 1 16 6.5V8" />
      <path d="M10 13h4" strokeLinecap="round" />
    </svg>
  );
}

function IconDoc({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="6" y="3.5" width="12" height="17" rx="2" />
      <path d="M9 9h6M9 12.5h6M9 16h4" strokeLinecap="round" />
    </svg>
  );
}

function IconLab({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M9 3v7.2L4.8 18.5A1.8 1.8 0 0 0 6.4 21h11.2a1.8 1.8 0 0 0 1.6-2.5L15 10.2V3" />
      <path d="M8.5 3h7" strokeLinecap="round" />
    </svg>
  );
}

/** Desk workspace — tiled panels. */
function IconDesk({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3.5" y="4.5" width="10" height="7" rx="1" />
      <rect x="15" y="4.5" width="5.5" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="17" height="6" rx="1" />
    </svg>
  );
}

/** Workbench intro — circle info. */
function IconIntro({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 11v5.5" strokeLinecap="round" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Feature suggestion — lightbulb. */
function IconSuggest({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path
        d="M9.5 18.5h5M10.25 21h3.5"
        strokeLinecap="round"
      />
      <path
        d="M8.2 14.2A5.75 5.75 0 1 1 15.8 14.2c-.55.7-1.05 1.35-1.2 2.3H9.4c-.15-.95-.65-1.6-1.2-2.3z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RailItem({
  href,
  active,
  icon,
  label,
  onNavigate,
  hard,
  onClick,
  onPrefetch,
  tourId,
}: {
  href?: string;
  active?: boolean;
  icon: React.ReactNode;
  label: string;
  onNavigate?: () => void;
  /** Full page navigation (marketing/home). */
  hard?: boolean;
  /** Prefer over href when set (e.g. settings modal). */
  onClick?: () => void;
  /** Hover/focus prefetch for click-opened lazy chunks. */
  onPrefetch?: () => void;
  /** Spotlight tour target. */
  tourId?: string;
}) {
  const className = `flex h-8 w-8 items-center justify-center rounded-none transition ${
    active
      ? "bg-[var(--sidebar-active)] text-[var(--brand-text)]"
      : "text-[color-mix(in_srgb,var(--muted)_88%,transparent)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--foreground)]"
  }`;
  const tourProps = tourId ? { "data-tour": tourId } : {};

  if (onClick) {
    return (
      <NavIconTooltip label={label} side="right">
        <button
          type="button"
          aria-label={label}
          className={className}
          {...tourProps}
          onMouseEnter={onPrefetch}
          onFocus={onPrefetch}
          onClick={() => {
            onClick();
            onNavigate?.();
          }}
        >
          {icon}
        </button>
      </NavIconTooltip>
    );
  }

  if (hard && href) {
    return (
      <NavIconTooltip label={label} side="right">
        <a
          href={href}
          aria-label={label}
          className={className}
          {...tourProps}
        >
          {icon}
        </a>
      </NavIconTooltip>
    );
  }

  return (
    <NavIconTooltip label={label} side="right">
      <Link
        href={href ?? "/"}
        aria-label={label}
        onClick={onNavigate}
        className={className}
        {...tourProps}
      >
        {icon}
      </Link>
    </NavIconTooltip>
  );
}

type Props = {
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  onNavigate?: () => void;
  showCollapse?: boolean;
};

/** Desktop product chrome: always a narrow icon rail (mockup-aligned). */
export function AppSidebar({ onNavigate }: Props) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const homeHref = localizedPath(locale, "/");

  const isHome = pathname === "/";
  const isMarkets = pathname === "/markets" || pathname.startsWith("/markets/");
  const isAnalysis =
    pathname.startsWith("/analysis") ||
    pathname.startsWith("/symbol") ||
    pathname.startsWith("/multi-chart");
  const isDesk = pathname.startsWith("/desk");
  const isPortfolio = pathname.startsWith("/portfolio");
  const isReview = pathname.startsWith("/review");
  const isStrategies = pathname.startsWith("/strategies");
  const settingsModal = useSettingsModalOptional();
  const guideOpen = useWorkbenchGuideStore((s) => s.open);
  const openGuide = useWorkbenchGuideStore((s) => s.openGuide);

  return (
    <aside className="flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--sidebar)]">
      {/* Same 40px box as symbol shell hairline — border painted by ::after so
          the T-junction with main content does not double-draw a step. */}
      <div className="relative box-border flex h-[var(--wb-topbar-h,40px)] max-h-[var(--wb-topbar-h,40px)] min-h-[var(--wb-topbar-h,40px)] shrink-0 items-center justify-center overflow-hidden">
        <a href={homeHref} className="relative z-10" aria-label={t("markets")}>
          <SiteLogo height={22} priority variant="mark" />
        </a>
        <span
          aria-hidden
          className="wb-sidebar-hairline pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[var(--border)]"
        />
      </div>

      <nav className="qt-scroll flex flex-1 flex-col items-center gap-2 overflow-y-auto px-1.5 py-3">
        <RailItem
          href={homeHref}
          active={isHome}
          icon={<IconHome />}
          label={t("home")}
          onNavigate={onNavigate}
          hard
        />
        <RailItem
          href="/markets"
          active={isMarkets}
          icon={<IconGrid />}
          label={t("markets")}
          onNavigate={onNavigate}
          tourId="nav-watchlist"
        />
        <RailItem
          href="/analysis"
          active={isAnalysis}
          icon={<IconChart />}
          label={t("analysis")}
          onNavigate={onNavigate}
        />
        <RailItem
          href="/desk"
          active={isDesk}
          icon={<IconDesk />}
          label={t("desk")}
          onNavigate={onNavigate}
        />
        <RailItem
          href="/portfolio"
          active={isPortfolio}
          icon={<IconBag />}
          label={t("portfolio")}
          onNavigate={onNavigate}
          tourId="nav-portfolio"
        />
        <RailItem
          href="/review"
          active={isReview}
          icon={<IconDoc />}
          label={t("review")}
          onNavigate={onNavigate}
          tourId="nav-review"
        />
        <RailItem
          href="/strategies"
          active={isStrategies}
          icon={<IconLab />}
          label={t("strategies")}
          onNavigate={onNavigate}
        />
      </nav>

      <div className="flex shrink-0 flex-col items-center gap-2 border-t border-[var(--border)] px-1.5 py-2">
        <RailItem
          active={guideOpen}
          icon={<IconIntro />}
          label={t("workbenchIntro")}
          onNavigate={onNavigate}
          onPrefetch={() => {
            void prefetchWorkbenchGuideModal();
          }}
          onClick={() => openGuide()}
        />
        <RailItem
          active={settingsModal?.open && settingsModal.section === "feedback"}
          icon={<IconSuggest />}
          label={t("featureSuggest")}
          onNavigate={onNavigate}
          onPrefetch={() => {
            void prefetchSettingsModal();
          }}
          onClick={() => settingsModal?.openSettings({ section: "feedback" })}
        />
        <RailItem
          active={
            Boolean(settingsModal?.open) &&
            settingsModal.section !== "feedback"
          }
          icon={<IconSettingsGear className="h-3.5 w-3.5" />}
          label={t("settings")}
          onNavigate={onNavigate}
          onPrefetch={() => {
            void prefetchSettingsModal();
          }}
          onClick={() => settingsModal?.openSettings()}
        />
      </div>
    </aside>
  );
}

/** Kept for MainAppShell API; rail is always compact. */
export function useSidebarCollapsed() {
  return [true, (_v: boolean) => {}] as const;
}
