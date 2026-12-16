"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { MarketingCtaBand } from "@/components/marketing/marketing-cta-band";
import { MCP_PUBLIC_URL } from "@/lib/mcp/public-url";

const TOOLS = [
  "get_chart_features",
  "get_strategy_summary",
  "get_replay_summary",
  "get_paper_snapshot",
  "get_process_summary",
] as const;

type HostId = "cursor" | "claude" | "workbuddy" | "doubao" | "other";

const HOSTS: HostId[] = [
  "cursor",
  "claude",
  "workbuddy",
  "doubao",
  "other",
];

function hostedSnippet(url: string): string {
  return `{
  "mcpServers": {
    "q-stock": {
      "url": "${url}",
      "headers": {
        "Authorization": "Bearer YOUR_MCP_TOKEN"
      }
    }
  }
}`;
}

function doubaoRemoteSnippet(url: string): string {
  return `{
  "mcpServers": {
    "q-stock": {
      "type": "streamable-http",
      "url": "${url}",
      "headers": {
        "Authorization": "Bearer YOUR_MCP_TOKEN"
      }
    }
  }
}`;
}

const SELF_HOST_SNIPPET = `{
  "mcpServers": {
    "q-stock": {
      "command": "npx",
      "args": ["tsx", "src/mcp/server.ts"],
      "cwd": "/absolute/path/to/q-stock",
      "env": {
        "QSTOCK_MCP_USER_ID": "YOUR_USER_ID",
        "DATABASE_URL": "postgresql://..."
      }
    }
  }
}`;

function CopyBlock({
  label,
  code,
  copiedLabel,
  copyLabel,
}: {
  label: string;
  code: string;
  copiedLabel: string;
  copyLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--panel)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)]/80 px-3.5 py-2.5">
        <p className="min-w-0 truncate text-xs text-[var(--muted)]">{label}</p>
        <button
          type="button"
          className="qt-btn qt-btn-ghost h-8 shrink-0 px-2.5 text-xs"
          onClick={() => void onCopy()}
        >
          {copied ? copiedLabel : copyLabel}
        </button>
      </div>
      <pre
        className="qt-scroll max-h-[240px] overflow-auto px-3.5 py-3 font-mono text-[11px] leading-[1.55] text-[var(--foreground)] sm:text-xs"
        style={{
          background: "color-mix(in srgb, var(--surface-2) 55%, var(--panel))",
        }}
      >
        {code}
      </pre>
    </div>
  );
}

function StepList({ items }: { items: string[] }) {
  return (
    <ol className="mt-4 space-y-3">
      {items.map((item, i) => (
        <li key={item} className="flex gap-3 text-sm leading-relaxed">
          <span
            aria-hidden
            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums text-[var(--brand-text)]"
            style={{
              background: "color-mix(in srgb, var(--brand) 14%, transparent)",
            }}
          >
            {i + 1}
          </span>
          <span className="text-[var(--muted)]">{item}</span>
        </li>
      ))}
    </ol>
  );
}

/** Marketing page: hosted MCP primary path + optional self-host. */
export function MarketingMcpPage() {
  const t = useTranslations("mcp");
  const [host, setHost] = useState<HostId>("cursor");
  const [showSelfHost, setShowSelfHost] = useState(false);

  const mcpUrl = MCP_PUBLIC_URL;
  const remoteCode = hostedSnippet(mcpUrl);
  const doubaoCode = doubaoRemoteSnippet(mcpUrl);

  return (
    <div className="flex min-h-dvh flex-col animate-[qtFade_0.45s_ease]">
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <header className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[var(--muted)]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
            {t("lead")}
          </p>
        </header>

        <div className="mt-8 space-y-12 sm:mt-10 sm:space-y-14">
          <aside
            className="rounded-2xl border border-[var(--border)] px-4 py-4 sm:px-5 sm:py-5"
            style={{
              background: "color-mix(in srgb, var(--brand) 8%, var(--panel))",
            }}
            role="status"
          >
            <p className="text-sm font-semibold text-[var(--brand-text)]">
              {t("statusTitle")}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
              {t("statusBody")}
            </p>
            <p className="mt-3 break-all font-mono text-xs text-[var(--foreground)]">
              {mcpUrl}
            </p>
          </aside>

          <section>
            <h2 className="text-lg font-semibold tracking-tight">
              {t("whatTitle")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              {t("whatBody")}
            </p>
            <ul className="mt-5 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--panel)]">
              {TOOLS.map((id) => (
                <li
                  key={id}
                  className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-baseline sm:gap-6 sm:px-5"
                >
                  <code className="shrink-0 font-mono text-xs font-semibold text-[var(--brand-text)] sm:w-[11.5rem]">
                    {id}
                  </code>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {t(`tool.${id}` as "tool.get_chart_features")}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
              {t("whatOut")}
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight">
              {t("connectTitle")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              {t("connectLead")}
            </p>
            <StepList items={[t("prep1"), t("prep2"), t("prep3")]} />
            <div className="mt-4">
              <Link
                href="/settings?section=account"
                className="qt-btn qt-btn-primary h-10 px-4 text-sm"
              >
                {t("ctaSettings")}
              </Link>
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight">
              {t("hostsTitle")}
            </h2>
            <div
              role="tablist"
              aria-label={t("hostsTitle")}
              className="mt-4 flex flex-wrap gap-2"
            >
              {HOSTS.map((id) => {
                const selected = host === id;
                const labelKey = `${id}Title` as
                  | "cursorTitle"
                  | "claudeTitle"
                  | "workbuddyTitle"
                  | "doubaoTitle"
                  | "otherTitle";
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={`qt-btn h-9 px-3 text-sm ${
                      selected ? "qt-btn-primary" : "qt-btn-ghost"
                    }`}
                    onClick={() => setHost(id)}
                  >
                    {t(labelKey)}
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              className="mt-5 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4 sm:p-5"
            >
              {host === "cursor" ? (
                <>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {t("cursorBody")}
                  </p>
                  <CopyBlock
                    label={t("cursorConfigLabel")}
                    code={remoteCode}
                    copyLabel={t("copy")}
                    copiedLabel={t("copied")}
                  />
                </>
              ) : null}

              {host === "claude" ? (
                <>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {t("claudeBody")}
                  </p>
                  <CopyBlock
                    label={t("claudeConfigLabel")}
                    code={remoteCode}
                    copyLabel={t("copy")}
                    copiedLabel={t("copied")}
                  />
                </>
              ) : null}

              {host === "workbuddy" ? (
                <>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {t("workbuddyBody")}
                  </p>
                  <CopyBlock
                    label={t("workbuddyConfigLabel")}
                    code={remoteCode}
                    copyLabel={t("copy")}
                    copiedLabel={t("copied")}
                  />
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {t("workbuddyHint")}
                  </p>
                </>
              ) : null}

              {host === "doubao" ? (
                <>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {t("doubaoBody")}
                  </p>
                  <CopyBlock
                    label={t("doubaoRemoteLabel")}
                    code={doubaoCode}
                    copyLabel={t("copy")}
                    copiedLabel={t("copied")}
                  />
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {t("doubaoHint")}
                  </p>
                </>
              ) : null}

              {host === "other" ? (
                <>
                  <p className="text-sm leading-relaxed text-[var(--muted)]">
                    {t("otherBody")}
                  </p>
                  <CopyBlock
                    label={t("otherConfigLabel")}
                    code={remoteCode}
                    copyLabel={t("copy")}
                    copiedLabel={t("copied")}
                  />
                </>
              ) : null}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold tracking-tight">
              {t("verifyTitle")}
            </h2>
            <StepList items={[t("verify1"), t("verify2"), t("verify3")]} />
          </section>

          <section>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 text-left"
              onClick={() => setShowSelfHost((v) => !v)}
              aria-expanded={showSelfHost}
            >
              <h2 className="text-lg font-semibold tracking-tight">
                {t("selfHostTitle")}
              </h2>
              <span className="text-sm text-[var(--muted)]">
                {showSelfHost ? t("selfHostHide") : t("selfHostShow")}
              </span>
            </button>
            {showSelfHost ? (
              <div className="mt-4 space-y-3">
                <p className="max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
                  {t("selfHostBody")}
                </p>
                <CopyBlock
                  label={t("selfHostConfigLabel")}
                  code={SELF_HOST_SNIPPET}
                  copyLabel={t("copy")}
                  copiedLabel={t("copied")}
                />
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-[var(--border)] px-4 py-5 sm:px-5">
            <h2 className="text-sm font-semibold tracking-tight">
              {t("roadmapTitle")}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              {t("roadmapBody")}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="qt-btn qt-btn-primary h-10 px-4 text-sm"
              >
                {t("ctaRegister")}
              </Link>
              <Link
                href="/settings?section=account"
                className="qt-btn qt-btn-ghost h-10 px-4 text-sm"
              >
                {t("ctaSettings")}
              </Link>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
              {t("footnote")}{" "}
              <Link
                href="/disclaimer"
                className="underline underline-offset-2 hover:text-[var(--foreground)]"
              >
                {t("footnoteDisclaimer")}
              </Link>
              {` ${t("footnoteAnd")} `}
              <Link
                href="/privacy"
                className="underline underline-offset-2 hover:text-[var(--foreground)]"
              >
                {t("footnotePrivacy")}
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
      <MarketingCtaBand />
    </div>
  );
}
