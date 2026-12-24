"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import {
  AlertFrequencySeg,
  type AlertFrequency,
} from "@/components/alerts/alert-frequency-seg";
import { SubmitButton } from "@/components/ui/submit-button";
import { QtSelect } from "@/components/ui/qt-select";
import {
  useAlerts,
  useCreateAlert,
  useDeleteAlert,
  usePatchAlert,
  type AlertRow,
} from "@/hooks/query/use-alerts";
import type { AssetType } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  symbol: string;
  assetType: AssetType;
  /** Prefill trigger price when creating. */
  defaultPrice?: string;
};

function statusTone(status: AlertRow["status"]) {
  if (status === "active") {
    return "bg-[var(--brand-soft)] text-[var(--brand-text)]";
  }
  if (status === "triggered") {
    return "bg-[var(--surface-2)] text-[var(--foreground)]";
  }
  return "bg-[var(--surface-2)] text-[var(--muted)]";
}

function freqKey(frequency: AlertRow["frequency"]) {
  if (frequency === "once") return "freq_once" as const;
  if (frequency === "daily") return "freq_daily" as const;
  return "freq_always" as const;
}

/** Per-symbol alert dialog: list if any exist, else create form. */
export function SymbolAlertModal({
  open,
  onClose,
  symbol,
  assetType,
  defaultPrice,
}: Props) {
  const t = useTranslations("alerts");
  const tCommon = useTranslations("common");
  const { data: session } = useSession();
  const signedIn = Boolean(session?.user);
  const [mounted, setMounted] = useState(false);
  const [condition, setCondition] = useState<"gte" | "lte">("gte");
  const [price, setPrice] = useState("");
  const [frequency, setFrequency] = useState<AlertFrequency>("always");
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const alertsQuery = useAlerts({ enabled: open && signedIn });
  const createAlert = useCreateAlert();
  const patchAlert = usePatchAlert();
  const deleteAlert = useDeleteAlert();

  const sym = symbol.toUpperCase();
  const filtered = useMemo(() => {
    const all = alertsQuery.data?.alerts ?? [];
    return all.filter(
      (a) =>
        a.symbol.toUpperCase() === sym && a.assetType === assetType,
    );
  }, [alertsQuery.data?.alerts, sym, assetType]);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setCondition("gte");
    setFrequency("always");
    setError(null);
    setActionId(null);
    setPrice(defaultPrice?.trim() || "");
  }, [open, symbol, assetType, defaultPrice]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const triggerPrice = Number(price);
    if (!Number.isFinite(triggerPrice) || triggerPrice <= 0) {
      setError(t("triggerPricePlaceholder"));
      return;
    }
    try {
      await createAlert.mutateAsync({
        symbol: sym,
        assetType,
        condition,
        triggerPrice,
        frequency,
      });
      setPrice("");
    } catch {
      setError(tCommon("error"));
    }
  }

  async function onPatchStatus(id: string, next: "active" | "disabled") {
    setActionId(id);
    try {
      await patchAlert.mutateAsync({ id, status: next });
    } finally {
      setActionId(null);
    }
  }

  async function onRemove(id: string) {
    setActionId(id);
    try {
      await deleteAlert.mutateAsync(id);
    } finally {
      setActionId(null);
    }
  }

  if (!mounted || !open) return null;

  const loading = signedIn && alertsQuery.isLoading;
  const showList = !loading && filtered.length > 0;
  const showForm = !loading && filtered.length === 0;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        aria-label={tCommon("close")}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("forSymbol", { symbol: sym })}
        className="settings-ui relative z-10 flex w-full max-w-[22rem] flex-col overflow-hidden rounded-none border border-[var(--border)] bg-[var(--panel)] shadow-[0_24px_80px_rgba(15,23,42,0.28)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <h2 className="min-w-0 truncate text-[15px] font-semibold tracking-tight text-[var(--foreground)]">
            {t("forSymbol", { symbol: sym })}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center border-0 bg-transparent text-[var(--muted)] transition hover:text-[var(--foreground)]"
            aria-label={tCommon("close")}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {loading ? (
            <p className="py-6 text-center text-[12px] text-[var(--muted)]">
              {tCommon("loading")}
            </p>
          ) : null}

          {showList ? (
            <ul className="divide-y divide-[var(--border)]">
              {filtered.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] tabular-nums text-[var(--foreground)]">
                      {a.condition === "gte" ? "≥" : "≤"} {a.triggerPrice}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--muted)]">
                      <span
                        className={`rounded-none px-1.5 py-px text-[10px] font-medium ${statusTone(a.status)}`}
                      >
                        {t(a.status)}
                      </span>
                      <span>·</span>
                      <span>{t(freqKey(a.frequency))}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {a.status === "active" ? (
                      <button
                        type="button"
                        disabled={actionId === a.id}
                        className="qt-btn qt-btn-ghost h-7 px-2 text-[12px] text-[var(--muted)]"
                        onClick={() => void onPatchStatus(a.id, "disabled")}
                      >
                        {t("disable")}
                      </button>
                    ) : (
                      <SubmitButton
                        type="button"
                        loading={actionId === a.id}
                        loadingLabel={tCommon("loading")}
                        className="qt-btn qt-btn-ghost h-7 px-2.5 text-[12px]"
                        onClick={() => void onPatchStatus(a.id, "active")}
                      >
                        {t("reactivate")}
                      </SubmitButton>
                    )}
                    <button
                      type="button"
                      disabled={actionId === a.id}
                      className="qt-btn qt-btn-ghost h-7 px-2 text-[12px] text-[var(--muted)] hover:text-[var(--danger)]"
                      aria-label={t("delete")}
                      title={t("delete")}
                      onClick={() => {
                        if (window.confirm(t("deleteConfirm"))) {
                          void onRemove(a.id);
                        }
                      }}
                    >
                      {t("delete")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          {showForm ? (
            <form
              onSubmit={(e) => void onSubmit(e)}
              className="flex flex-col gap-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1 text-[12px]">
                  <span className="block text-[var(--muted)]">
                    {t("condition")}
                  </span>
                  <QtSelect
                    value={condition}
                    onChange={(v) => setCondition(v as "gte" | "lte")}
                    aria-label={t("condition")}
                    options={[
                      { value: "gte", label: t("gte") },
                      { value: "lte", label: t("lte") },
                    ]}
                  />
                </div>
                <label className="space-y-1 text-[12px]">
                  <span className="block text-[var(--muted)]">
                    {t("triggerPrice")}
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    autoFocus
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder={t("triggerPricePlaceholder")}
                    aria-label={t("triggerPrice")}
                    className="qt-input h-9 w-full px-2.5 text-[13px] tabular-nums leading-none"
                  />
                </label>
              </div>
              <AlertFrequencySeg
                value={frequency}
                onChange={setFrequency}
              />
              {error ? (
                <p className="text-[12px] text-[var(--danger)]">{error}</p>
              ) : null}
              <SubmitButton
                type="submit"
                loading={createAlert.isPending}
                loadingLabel={tCommon("loading")}
                className="qt-btn-primary alert-modal-submit mt-4 w-full text-[14px] font-medium"
              >
                {t("create")}
              </SubmitButton>
            </form>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
