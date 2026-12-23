"use client";

import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import { prefetchLoginModal } from "@/components/layout/shell-ui-prefetch";
import { useMounted } from "@/hooks/use-mounted";

/** H5 login-state chip grouped with the setup CTA at the header's right edge. */
export function MobileLoginStateButton() {
  const t = useTranslations("nav");
  const { data: session } = useSession();
  const mounted = useMounted();
  const loginModal = useLoginModalOptional();
  const user = session?.user;

  if (!mounted) {
    return <span className="inline-block h-6 w-6 shrink-0" aria-hidden />;
  }

  if (user) {
    const name = user.name?.trim() || user.email?.split("@")[0] || "User";
    const initial = (
      user.name?.trim()?.[0] ||
      user.email?.[0] ||
      "U"
    ).toUpperCase();
    return (
      <Link
        href="/mine"
        title={name}
        aria-label={name}
        className="qt-btn qt-btn-ghost h-6 w-6 shrink-0 rounded-none text-[10px] font-bold leading-none lg:hidden"
      >
        {initial}
      </Link>
    );
  }

  const cls =
    "qt-btn qt-btn-ghost h-6 shrink-0 rounded-none px-1 text-[10px] leading-none lg:hidden";

  if (loginModal) {
    return (
      <button
        type="button"
        className={cls}
        onMouseEnter={() => {
          void prefetchLoginModal();
        }}
        onFocus={() => {
          void prefetchLoginModal();
        }}
        onClick={loginModal.openLogin}
      >
        {t("login")}
      </button>
    );
  }

  return (
    <Link href="/login" className={cls}>
      {t("login")}
    </Link>
  );
}
