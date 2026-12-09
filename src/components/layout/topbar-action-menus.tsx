"use client";

import { signOut } from "next-auth/react";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import {
  locales,
  languageLabels,
  localeCode,
  type AppLocale,
} from "@/i18n/config";

export type TopbarAlertItem = {
  id: string;
  symbol: string;
  assetType: string;
  condition: "gte" | "lte";
  triggerPrice: number;
  status: "active" | "triggered" | "disabled";
  triggeredAt?: string | null;
};

export function LanguageMenuPanel({
  locale,
  onClose,
}: {
  locale: string;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div role="listbox" className="p-1">
      {locales.map((l) => {
        const active = l === locale;
        return (
          <button
            key={l}
            type="button"
            role="option"
            aria-selected={active}
            className={`flex w-full items-center gap-2 rounded-none px-2.5 py-2 text-left text-sm transition-colors hover:bg-[var(--sidebar-hover)] ${
              active
                ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]"
                : "text-[var(--foreground)]"
            }`}
            onClick={() => {
              onClose();
              if (!active) router.replace(pathname, { locale: l as AppLocale });
            }}
          >
            <span
              className={`inline-flex w-7 items-center justify-center rounded-none border px-0.5 py-0.5 text-[10px] font-bold ${
                active
                  ? "border-[var(--brand-text)] text-[var(--brand-text)]"
                  : "border-[var(--border)] bg-[var(--sidebar-hover)] text-[var(--muted)]"
              }`}
            >
              {localeCode(l)}
            </span>
            <span className="truncate">{languageLabels[l]}</span>
            {active ? (
              <svg
                className="ml-auto h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function UserMenuPanel({
  name,
  email,
  settingsLabel,
  portfolioLabel,
  reviewLabel,
  logoutLabel,
  onClose,
  onOpenSettings,
  onPrefetchSettings,
}: {
  name: string;
  email?: string | null;
  settingsLabel: string;
  portfolioLabel: string;
  reviewLabel: string;
  logoutLabel: string;
  onClose: () => void;
  onOpenSettings: () => void;
  onPrefetchSettings?: () => void;
}) {
  const router = useRouter();

  return (
    <>
      <div className="border-b border-[var(--aw-hairline,var(--border))] px-3 py-2.5">
        <div className="truncate text-sm font-medium text-[var(--foreground)]">
          {name}
        </div>
        {email ? (
          <div className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
            {email}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--sidebar-hover)]"
        onMouseEnter={onPrefetchSettings}
        onFocus={onPrefetchSettings}
        onClick={() => {
          onClose();
          onOpenSettings();
        }}
      >
        {settingsLabel}
      </button>
      <Link
        href="/portfolio"
        className="block px-3 py-2 text-sm hover:bg-[var(--sidebar-hover)]"
        onClick={onClose}
      >
        {portfolioLabel}
      </Link>
      <Link
        href="/review"
        className="block px-3 py-2 text-sm hover:bg-[var(--sidebar-hover)]"
        onClick={onClose}
      >
        {reviewLabel}
      </Link>
      <button
        type="button"
        className="block w-full px-3 py-2 text-left text-sm text-[var(--down)] hover:bg-[var(--sidebar-hover)]"
        onClick={() => {
          onClose();
          void signOut({ redirect: false }).then(() => {
            router.refresh();
          });
        }}
      >
        {logoutLabel}
      </button>
    </>
  );
}
