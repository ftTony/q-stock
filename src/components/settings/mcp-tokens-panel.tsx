"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { InlineLoading } from "@/components/ui/panel-skeleton";
import { SETTINGS_BTN_PRIMARY } from "@/components/settings/settings-btn";
import { SettingsSection } from "@/components/settings/settings-section";

type TokenRow = {
  id: string;
  label: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

type Created = {
  id: string;
  label: string;
  prefix: string;
  token: string;
};

const ACTION =
  "shrink-0 text-[12px] font-medium leading-none text-[var(--brand-text)] hover:underline disabled:opacity-50";
/** Revoke — always danger red (not --down, which flips with A-share green-down). */
const ACTION_DANGER =
  "shrink-0 text-[12px] font-medium leading-none text-[var(--danger)] hover:underline disabled:opacity-50";

export function McpTokensPanel() {
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const [tokens, setTokens] = useState<TokenRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("");
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/user/mcp-tokens");
      if (!res.ok) throw new Error("load");
      const data = (await res.json()) as { tokens: TokenRow[] };
      setTokens(data.tokens ?? []);
    } catch {
      setError(t("mcpLoadError"));
      setTokens([]);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function onCreate() {
    setBusy(true);
    setError(null);
    setCreated(null);
    try {
      const res = await fetch("/api/user/mcp-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: label.trim() || undefined }),
      });
      const data = (await res.json()) as Created & { error?: string };
      if (!res.ok) throw new Error(data.error || "create");
      setCreated({
        id: data.id,
        label: data.label,
        prefix: data.prefix,
        token: data.token,
      });
      setLabel("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("mcpCreateError"));
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/user/mcp-tokens/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("revoke");
      if (created?.id === id) setCreated(null);
      await load();
    } catch {
      setError(t("mcpRevokeError"));
    } finally {
      setBusy(false);
    }
  }

  async function copyToken(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* ignore */
    }
  }

  const hasList = (tokens?.length ?? 0) > 0 || Boolean(created);

  return (
    <SettingsSection
      title={t("mcpTitle")}
      trailing={
        <Link href="/mcp" className={ACTION}>
          {t("mcpDocsLink")}
        </Link>
      }
    >
      <p className="text-[13px] leading-relaxed text-[var(--muted)]">
        {t("mcpHint")}
      </p>

      {error ? (
        <p className="text-[13px] text-[var(--down)]">{error}</p>
      ) : null}

      <div className="flex min-w-0 items-center gap-2.5">
        <input
          className="qt-input h-9 min-w-0 flex-1 px-3 text-[14px] leading-none"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t("mcpLabelPlaceholder")}
          maxLength={64}
          disabled={busy}
          aria-label={t("mcpLabelPlaceholder")}
        />
        <button
          type="button"
          className={SETTINGS_BTN_PRIMARY}
          disabled={busy}
          onClick={() => void onCreate()}
        >
          {t("mcpCreate")}
        </button>
      </div>

      {tokens === null ? (
        <InlineLoading label={tCommon("loading")} className="text-[13px]" />
      ) : null}

      {tokens && !hasList ? (
        <p className="text-[13px] text-[var(--muted)]">{t("mcpEmpty")}</p>
      ) : null}

      {hasList && tokens ? (
        <ul className="divide-y divide-[var(--aw-hairline,var(--border))]">
          {tokens.map((row) => {
            const isNew = created?.id === row.id;
            return (
              <li
                key={row.id}
                className="py-2"
                style={
                  isNew
                    ? {
                        background:
                          "color-mix(in srgb, var(--brand) 6%, transparent)",
                      }
                    : undefined
                }
              >
                {/* Same spine as collapsed rows: title left, actions right */}
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-[13px] font-medium leading-tight">
                    {row.label || t("mcpUntitled")}
                    {!isNew ? (
                      <span className="ml-2 font-mono text-[11px] font-normal text-[var(--muted)]">
                        {row.prefix}…
                      </span>
                    ) : null}
                  </p>
                  <div className="flex shrink-0 items-center gap-x-3">
                    {isNew && created ? (
                      <>
                        <button
                          type="button"
                          className={ACTION}
                          onClick={() => void copyToken(created.token)}
                        >
                          {copied ? t("mcpCopied") : t("mcpCopyToken")}
                        </button>
                        <button
                          type="button"
                          className={ACTION}
                          onClick={() => setCreated(null)}
                        >
                          {t("mcpDismissCreated")}
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      className={ACTION_DANGER}
                      disabled={busy}
                      onClick={() => void onRevoke(row.id)}
                    >
                      {t("mcpRevoke")}
                    </button>
                  </div>
                </div>
                {isNew && created ? (
                  <div className="mt-1.5 space-y-1">
                    <p className="text-[11px] leading-snug text-[var(--brand-text)]">
                      {t("mcpCreatedOnce")}
                    </p>
                    <code className="block break-all font-mono text-[11px] leading-snug">
                      {created.token}
                    </code>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </SettingsSection>
  );
}
