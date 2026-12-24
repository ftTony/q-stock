"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { InlineLoading } from "@/components/ui/panel-skeleton";
import {
  SETTINGS_BTN_GHOST,
  SETTINGS_BTN_PRIMARY,
} from "@/components/settings/settings-btn";
import { SettingsSection } from "@/components/settings/settings-section";
import { useInvites } from "@/hooks/query/use-invites";
import { trackBillingClick } from "@/lib/billing/client-events";

type InvitePayload = {
  invites?: Array<{
    code: string;
    used: boolean;
    usedAt: string | null;
    inviteLink: string;
  }>;
  invite?: { code: string; inviteLink: string } | null;
  invitedCount?: number;
  aiQuota?: { used: number; limit: number; remaining: number };
};

export function InvitePanel() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const invitesQuery = useInvites();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const payload = invitesQuery.data as InvitePayload | undefined;
  const invite =
    payload?.invite ??
    payload?.invites?.find((r) => !r.used) ??
    payload?.invites?.[0] ??
    null;
  const invitedCount = payload?.invitedCount ?? 0;
  const aiQuota = payload?.aiQuota ?? null;
  const error = invitesQuery.isError ? t("inviteLoadError") : null;
  const loaded = invitesQuery.isSuccess;

  useEffect(() => {
    if (!copiedKey) return;
    const timer = setTimeout(() => setCopiedKey(null), 2000);
    return () => clearTimeout(timer);
  }, [copiedKey]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      void trackBillingClick("click_invite");
    } catch {
      /* ignore */
    }
  }

  return (
    <SettingsSection title={t("inviteTitle")}>
      <p className="text-[13px] leading-relaxed text-[var(--muted)]">
        {t("inviteHint")}
      </p>

      {aiQuota || loaded ? (
        <p className="text-[13px] leading-snug text-[var(--muted)]">
          {aiQuota
            ? t("inviteAiBonus", {
                remaining: aiQuota.remaining,
                limit: aiQuota.limit,
              })
            : null}
          {aiQuota && loaded ? " · " : null}
          {loaded ? t("inviteSuccessCount", { count: invitedCount }) : null}
        </p>
      ) : null}

      {error ? (
        <p className="text-[13px] text-[var(--down)]">{error}</p>
      ) : null}

      {!loaded && !error ? (
        <InlineLoading label={tCommon("loading")} className="text-[13px]" />
      ) : null}

      {loaded && !invite ? (
        <p className="text-[13px] text-[var(--muted)]">{t("inviteEmpty")}</p>
      ) : null}

      {invite ? (
        <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-center">
          <input
            readOnly
            value={invite.code}
            className="qt-input h-9 min-w-0 flex-1 px-3 font-mono text-[14px] leading-none tabular-nums"
            aria-label={t("inviteTitle")}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              className={SETTINGS_BTN_GHOST}
              onClick={() =>
                void copyText(
                  "code",
                  t("inviteShareCode", { code: invite.code }),
                )
              }
            >
              {copiedKey === "code" ? t("inviteCopied") : t("inviteCopyCode")}
            </button>
            <button
              type="button"
              className={SETTINGS_BTN_PRIMARY}
              onClick={() =>
                void copyText(
                  "link",
                  t("inviteShareLink", { link: invite.inviteLink }),
                )
              }
            >
              {copiedKey === "link" ? t("inviteCopied") : t("inviteCopyLink")}
            </button>
          </div>
        </div>
      ) : null}
    </SettingsSection>
  );
}
