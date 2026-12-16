"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AiLoginButton } from "@/components/ai/ai-login-button";
import { useAiAccess } from "@/components/ai/use-ai-access";
import {
  AiChatComposerMoreToggle,
  AiChatComposerMoreTools,
} from "@/components/market/ai-chat-composer-more";
import { AiChatRegionChip } from "@/components/market/ai-chat-region-chip";
import type { AiChartReadController } from "@/components/market/use-ai-chart-read";
import { InlineLoading } from "@/components/ui/panel-skeleton";
import { SubmitButton } from "@/components/ui/submit-button";
import { TopToast } from "@/components/ui/top-toast";
import { useChartRegionAskStore } from "@/stores/chart-region-ask-store";
import type { AssetType } from "@/lib/types";

type ChatMsg = { role: "user" | "assistant"; content: string };

export function AiChatPanel(props: {
  symbol: string;
  assetType: AssetType;
  layout?: "embed" | "page";
  onOpenHistory?: () => void;
  /**
   * When false, parent owns history (desk toolbar). Default true for embed.
   */
  historyInComposer?: boolean;
  /** When set, load this session from the server then clear via onLoadSessionDone. */
  loadSessionId?: string | null;
  onLoadSessionDone?: () => void;
  /** Increment to start a blank conversation. */
  newChatNonce?: number;
  /** Run desk chart-read for the attached region (optional). */
  onReadRegion?: () => void;
  /** When false, hide region-select (no chart on page). Default true. */
  chartRegionEnabled?: boolean;
  /**
   * Desk layout: chart-read + history live under composer「更多」,
   * not in the pane header.
   */
  composerChart?: AiChartReadController;
}) {
  const t = useTranslations("aiChat");
  const tAi = useTranslations("ai");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const access = useAiAccess();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [hydrating, setHydrating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const page = props.layout === "page";
  const historyInComposer = props.historyInComposer !== false;
  const chartRegionEnabled = props.chartRegionEnabled !== false;
  const composerTools = Boolean(props.composerChart);
  const region = useChartRegionAskStore((s) => s.region);
  const selectActive = useChartRegionAskStore((s) => s.selectActive);
  const clearRegion = useChartRegionAskStore((s) => s.clearRegion);

  useEffect(() => {
    clearRegion();
  }, [props.symbol, props.assetType, clearRegion]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setHydrating(true);
      setError(null);
      setInput("");
      if (!access.loggedIn) {
        setSessionId(null);
        setMessages([]);
        setHydrating(false);
        return;
      }
      try {
        const qs = new URLSearchParams({
          symbol: props.symbol,
          assetType: props.assetType,
          latest: "1",
        });
        const res = await fetch(`/api/ai/chat/sessions?${qs}`);
        if (!res.ok) throw new Error("load");
        const data = (await res.json()) as {
          session: { id: string; messages: ChatMsg[] } | null;
        };
        if (cancelled) return;
        if (data.session) {
          setSessionId(data.session.id);
          setMessages(
            data.session.messages.filter(
              (m) => m.role === "user" || m.role === "assistant",
            ),
          );
        } else {
          setSessionId(null);
          setMessages([]);
        }
      } catch {
        if (!cancelled) {
          setSessionId(null);
          setMessages([]);
        }
      } finally {
        if (!cancelled) setHydrating(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.symbol, props.assetType, access.loggedIn]);

  useEffect(() => {
    if (!props.loadSessionId) return;
    let cancelled = false;
    (async () => {
      setHydrating(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/ai/chat/sessions/${props.loadSessionId}`,
        );
        if (!res.ok) throw new Error("load");
        const data = (await res.json()) as {
          session: { id: string; messages: ChatMsg[] };
        };
        if (cancelled) return;
        setSessionId(data.session.id);
        setMessages(
          data.session.messages.filter(
            (m) => m.role === "user" || m.role === "assistant",
          ),
        );
      } catch {
        if (!cancelled) setError(t("historyLoadError"));
      } finally {
        if (!cancelled) {
          setHydrating(false);
          props.onLoadSessionDone?.();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.loadSessionId, props.onLoadSessionDone, t]);

  useEffect(() => {
    if (!props.newChatNonce) return;
    setSessionId(null);
    setMessages([]);
    setError(null);
  }, [props.newChatNonce]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function persist(nextMessages: ChatMsg[], id: string | null) {
    if (!access.loggedIn || nextMessages.length === 0) return id;
    try {
      const res = await fetch("/api/ai/chat/sessions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: id ?? undefined,
          symbol: props.symbol,
          assetType: props.assetType,
          messages: nextMessages,
        }),
      });
      if (!res.ok) return id;
      const data = (await res.json()) as { id: string };
      setSessionId(data.id);
      return data.id;
    } catch {
      return id;
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!access.loggedIn) return;
    const text = input.trim();
    if (!text || busy) return;

    if (!(await access.ensureQuota())) return;

    const prev = messages;
    const next: ChatMsg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: props.symbol,
          assetType: props.assetType,
          locale,
          ...(region
            ? { fromMs: region.fromMs, toMs: region.toMs }
            : {}),
          messages: next.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!res.ok) {
        if (access.handleAiHttpError(res.status)) {
          setMessages(prev);
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error || t("error"));
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error(t("error"));

      const decoder = new TextDecoder();
      let assistant = "";
      setMessages([...next, { role: "assistant", content: "" }]);

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        assistant += decoder.decode(value, { stream: true });
        setMessages([...next, { role: "assistant", content: assistant }]);
      }

      const finalMsgs: ChatMsg[] = [
        ...next,
        { role: "assistant", content: assistant },
      ];
      setMessages(finalMsgs);
      await persist(finalMsgs, sessionId);
      void access.refreshQuota();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={
        page
          ? "aw-ai-section aw-ai-chat"
          : "mt-6 space-y-3 border-t border-[var(--border)] pt-4"
      }
    >
      <TopToast
        key={access.toastKey}
        message={access.toastMsg}
        tone={access.toastTone}
        onDismiss={access.dismissToast}
      />

      {/* Embed: title + actions on top. Desk: actions sit above composer. */}
      {!page ? (
        <div className="flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">{t("title")}</h3>
            <p className="text-xs text-[var(--muted)]">
              {t("subtitle", { symbol: props.symbol })}
            </p>
          </div>
          {access.loggedIn ? (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSessionId(null);
                  setMessages([]);
                  setError(null);
                }}
                disabled={busy || (!sessionId && messages.length === 0)}
                className="qt-btn-ghost rounded-md px-2 py-1 text-[14px] text-[var(--muted)] hover:text-[var(--foreground)] disabled:opacity-50"
              >
                {t("newChat")}
              </button>
              {props.onOpenHistory ? (
                <button
                  type="button"
                  onClick={props.onOpenHistory}
                  disabled={busy}
                  className="qt-btn-ghost rounded-md px-2 py-1 text-[14px] text-[var(--muted)] hover:text-[var(--foreground)] disabled:opacity-50"
                >
                  {t("history")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={
          page
            ? "aw-ai-thread space-y-2.5 overflow-y-auto overscroll-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : "max-h-64 space-y-2 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/40 p-3 text-sm qt-scroll"
        }
      >
        {hydrating ? (
          page ? (
            <div className="aw-ai-thread-empty" role="status" aria-busy="true">
              <InlineLoading
                label={tCommon("loading")}
                className="text-[12px]"
              />
            </div>
          ) : (
            <div className="flex min-h-[6rem] items-center justify-center py-6">
              <InlineLoading
                label={tCommon("loading")}
                className="text-[12px]"
              />
            </div>
          )
        ) : null}
        {!hydrating && messages.length === 0 && (
          page ? (
            <div className="aw-ai-thread-empty">
              <p className="aw-ai-thread-empty-title">{t("empty")}</p>
              <p className="aw-ai-thread-empty-hint">{t("placeholder")}</p>
            </div>
          ) : (
            <p className="text-[12px] text-[var(--muted)]">{t("empty")}</p>
          )
        )}
        {messages.map((m, i) => (
          <div
            key={`${m.role}-${i}-${m.content.slice(0, 12)}`}
            className={
              page
                ? m.role === "user"
                  ? "aw-ai-msg-user"
                  : "aw-ai-msg-assistant"
                : m.role === "user"
                  ? "ml-6 rounded-[11px] bg-[var(--brand-soft)] px-3 py-2 text-[var(--brand-text)]"
                  : "mr-4 rounded-[11px] border border-[var(--border)] bg-[var(--panel)] px-3 py-2 whitespace-pre-wrap"
            }
          >
            {m.content || (busy && i === messages.length - 1 ? "…" : "")}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p
          className={
            page
              ? "shrink-0 text-sm text-[var(--down)]"
              : "text-xs text-[var(--down)]"
          }
        >
          {error}
        </p>
      )}

      {chartRegionEnabled && region ? (
        <AiChatRegionChip
          selecting={selectActive}
          onClear={clearRegion}
          onRead={props.onReadRegion}
          labels={{
            chip: t("regionChip", {
              from: new Date(region.fromMs).toISOString().slice(0, 10),
              to: new Date(region.toMs).toISOString().slice(0, 10),
              count: region.barCount,
            }),
            clear: t("regionClear"),
            read: t("regionRead"),
          }}
        />
      ) : null}

      <p className={page ? "aw-ai-legal shrink-0" : "aw-caption"}>
        {tAi("disclaimer")}
      </p>
      <form
        onSubmit={onSend}
        className={page ? "aw-ai-composer shrink-0" : "flex items-center gap-2"}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("placeholder")}
          disabled={busy || !access.loggedIn || hydrating}
          className={
            page
              ? "aw-ai-input min-w-0 flex-1"
              : "qt-input min-w-0 flex-1 px-3 py-2 text-[14px]"
          }
          maxLength={2000}
        />
        {access.loggedIn ? (
          <SubmitButton
            loading={busy}
            showElapsed={(s) => tAi("elapsed", { seconds: s })}
            className={
              page
                ? "aw-ai-send shrink-0"
                : "qt-btn-primary shrink-0 px-3 py-2"
            }
          >
            {t("send")}
          </SubmitButton>
        ) : (
          <AiLoginButton
            className={
              page
                ? "aw-ai-send inline-flex shrink-0 items-center justify-center"
                : "qt-btn-primary inline-flex shrink-0 items-center justify-center px-4 py-2.5 text-[14px] font-medium"
            }
          />
        )}
        {composerTools && access.loggedIn && props.composerChart ? (
          <AiChatComposerMoreToggle
            open={moreOpen}
            onToggle={() => setMoreOpen((v) => !v)}
            disabled={busy || hydrating}
          />
        ) : null}
        {page &&
        !composerTools &&
        historyInComposer &&
        access.loggedIn &&
        props.onOpenHistory ? (
          <button
            type="button"
            onClick={props.onOpenHistory}
            disabled={busy}
            className="aw-ai-history-link shrink-0 disabled:opacity-50"
          >
            {t("viewHistory")}
          </button>
        ) : null}
      </form>
      {composerTools && moreOpen && access.loggedIn && props.composerChart ? (
        <AiChatComposerMoreTools
          chart={props.composerChart}
          onOpenHistory={props.onOpenHistory}
          chartRegionEnabled={chartRegionEnabled}
          disabled={busy || hydrating}
        />
      ) : null}
    </section>
  );
}
