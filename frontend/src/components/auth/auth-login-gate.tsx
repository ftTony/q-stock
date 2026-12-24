"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import { AccountPageFill } from "@/components/auth/account-page-fill";
import {
  AUTH_LOGIN_CTA_COMPACT,
  AUTH_LOGIN_CTA_DEFAULT,
} from "@/components/auth/auth-login-cta";
import { prefetchLoginModal } from "@/components/layout/shell-ui-prefetch";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { SHELL_AUTH_LAZY_NAMESPACES } from "@/i18n/client-messages";


export { AUTH_LOGIN_CTA_COMPACT, AUTH_LOGIN_CTA_DEFAULT };

/** Shared login mark — symbol docks / lab sidebar guest rails. */
export function AuthLoginArt({
  compact,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 160 120"
      className={
        className ??
        (compact
          ? "h-16 w-auto text-[var(--brand)]"
          : "h-28 w-auto text-[var(--brand)]")
      }
      aria-hidden
    >
      <ellipse cx="80" cy="108" rx="44" ry="7" fill="currentColor" opacity="0.1" />
      <rect
        x="38"
        y="28"
        width="84"
        height="68"
        rx="0"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />
      <circle
        cx="80"
        cy="52"
        r="14"
        fill="color-mix(in srgb, var(--brand) 14%, var(--panel))"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="80" cy="48" r="5" fill="currentColor" opacity="0.55" />
      <path
        d="M68 62c2.5-4 7-6.5 12-6.5s9.5 2.5 12 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect
        x="52"
        y="78"
        width="56"
        height="8"
        rx="0"
        fill="currentColor"
        opacity="0.16"
      />
    </svg>
  );
}

type AuthLoginGateProps = {
  className?: string;
  title?: string;
  body?: string;
  hint?: string;
  /** Narrow column (e.g. symbol watchlist) — tighter art + full-width CTA. */
  compact?: boolean;
  /**
   * Account pages: H5 white full-bleed under the top bar;
   * desktop keeps the prior bordered panel card.
   */
  fill?: boolean;
};

function AuthLoginGateInner(props: AuthLoginGateProps) {
  const tNav = useTranslations("nav");
  const tAuth = useTranslations("auth");
  const loginModal = useLoginModalOptional();
  // Defaults use `auth` namespace; callers that need watchlist copy pass props.
  const title = props.title ?? tAuth("loginTitle");
  const body = props.body ?? "";
  const hint = props.hint ?? "";
  const compact = Boolean(props.compact);
  const fill = Boolean(props.fill) && !compact;
  const ctaClass = compact ? AUTH_LOGIN_CTA_COMPACT : AUTH_LOGIN_CTA_DEFAULT;

  const inner = (
    <>
      <AuthLoginArt compact={compact} />
      <h3
        className={
          compact
            ? "mt-3 text-[13px] font-semibold tracking-tight text-[var(--foreground)]"
            : "mt-4 text-base font-semibold tracking-tight"
        }
      >
        {title}
      </h3>
      <p
        className={
          compact
            ? "mt-1.5 max-w-[16rem] text-[12px] leading-relaxed text-[var(--muted)]"
            : "mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--muted)]"
        }
      >
        {body}
      </p>
      {loginModal ? (
        <button
          type="button"
          className={ctaClass}
          onMouseEnter={() => {
            void prefetchLoginModal();
          }}
          onFocus={() => {
            void prefetchLoginModal();
          }}
          onClick={loginModal.openLogin}
        >
          {tNav("login")}
        </button>
      ) : (
        <Link href="/login" className={ctaClass}>
          {tNav("login")}
        </Link>
      )}
      {hint ? (
        <p
          className={
            compact
              ? "mt-2.5 max-w-[16rem] text-[11px] leading-relaxed text-[var(--muted)]"
              : "mt-3 max-w-2xl text-[14px] leading-relaxed text-[var(--muted)]"
          }
        >
          {hint}
        </p>
      ) : null}
    </>
  );

  if (compact) {
    return (
      <div
        className={`flex w-full flex-col items-center px-1 text-center ${props.className ?? ""}`}
      >
        {inner}
      </div>
    );
  }

  if (fill) {
    return (
      <AccountPageFill
        className={`items-center justify-center px-6 py-10 text-center ${props.className ?? ""}`}
      >
        {inner}
      </AccountPageFill>
    );
  }

  return (
    <div
      className={`qt-panel flex min-h-[16rem] w-full flex-col items-center justify-center px-6 py-10 text-center ${props.className ?? ""}`}
    >
      {inner}
    </div>
  );
}

/** Centered sign-in prompt — loads `auth` copy on mount (not in shell). */
export function AuthLoginGate(props: AuthLoginGateProps) {
  return (
    <LazyMergeMessages namespaces={SHELL_AUTH_LAZY_NAMESPACES}>
      <AuthLoginGateInner {...props} />
    </LazyMergeMessages>
  );
}
