"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PAPER_CURRENCIES, type PaperCurrency } from "@/lib/trading/currencies";
import { SubmitButton } from "@/components/ui/submit-button";
import { QtSelect } from "@/components/ui/qt-select";

type AccountType = "cash" | "margin";

type Wallet = { currency: PaperCurrency; balance: number };

type Props = {
  accountType: AccountType;
  wallets: Wallet[];
  borrowedBalance?: number;
  onDone?: () => void;
  className?: string;
  compact?: boolean;
};

function swapPair(
  from: PaperCurrency,
  to: PaperCurrency,
): { from: PaperCurrency; to: PaperCurrency } {
  return { from: to, to: from };
}

export function FxConvertPanel({
  accountType,
  wallets,
  borrowedBalance = 0,
  onDone,
  className,
  compact = false,
}: Props) {
  const t = useTranslations("trading");
  const [from, setFrom] = useState<PaperCurrency>("USD");
  const [to, setTo] = useState<PaperCurrency>("HKD");
  const [amount, setAmount] = useState("1000");
  const [repayAmount, setRepayAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [hintOpen, setHintOpen] = useState(false);

  const fromBal = wallets.find((w) => w.currency === from)?.balance ?? 0;
  const currencyOptions = useMemo(
    () => PAPER_CURRENCIES.map((c) => ({ value: c, label: c })),
    [],
  );

  async function submitFx() {
    const fromAmount = Number(amount);
    if (!(fromAmount > 0)) {
      setMsg(t("fxInvalidAmount"));
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/trading/fx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountType, from, to, fromAmount }),
      });
      const data = (await res.json()) as {
        error?: string;
        conversion?: { toAmount: number; borrowedUsdDelta: number };
      };
      if (!res.ok) {
        setMsg(data.error ?? t("fxFailed"));
        return;
      }
      const borrowed = data.conversion?.borrowedUsdDelta ?? 0;
      setMsg(
        borrowed > 0
          ? t("fxOkBorrowed", {
              toAmount: String(data.conversion?.toAmount ?? ""),
              to,
              borrowed: String(borrowed),
            })
          : t("fxOk", {
              toAmount: String(data.conversion?.toAmount ?? ""),
              to,
            }),
      );
      onDone?.();
    } catch {
      setMsg(t("fxFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function submitRepay() {
    const n = Number(repayAmount);
    if (!(n > 0)) {
      setMsg(t("fxInvalidAmount"));
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/trading/repay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: n }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(data.error ?? t("repayFailed"));
        return;
      }
      setMsg(t("repayOk"));
      onDone?.();
    } catch {
      setMsg(t("repayFailed"));
    } finally {
      setBusy(false);
    }
  }

  const root =
    className ?? "space-y-3 border-t border-[var(--border)] pt-3";

  return (
    <div className={root}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[12px] font-semibold text-[var(--foreground)]">
          {t("fxTitle")}
        </h3>
        <button
          type="button"
          className="text-[11px] text-[var(--brand-text)] underline-offset-2 hover:underline"
          onClick={() => setHintOpen((v) => !v)}
          aria-expanded={hintOpen}
        >
          {hintOpen ? t("fxHintHide") : t("fxHintShow")}
        </button>
      </div>
      {hintOpen ? (
        <p className="text-[11px] leading-snug text-[var(--muted)]">
          {t("fxHint")}
        </p>
      ) : null}

      <ul className="grid grid-cols-2 divide-x divide-y divide-[var(--border)] border border-[var(--border)] text-[12px] tabular-nums">
        {wallets.map((w) => (
          <li
            key={w.currency}
            className={`flex items-baseline justify-between gap-2 px-2.5 py-2 ${
              w.currency === from
                ? "bg-[color-mix(in_srgb,var(--brand)_6%,transparent)]"
                : ""
            }`}
          >
            <span className="text-[11px] text-[var(--muted)]">{w.currency}</span>
            <span className="font-medium">{w.balance.toFixed(2)}</span>
          </li>
        ))}
      </ul>

      <div className={compact ? "space-y-2" : "space-y-2"}>
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
          <div className="min-w-0 space-y-1 text-[11px] text-[var(--muted)]">
            <span>{t("fxFrom")}</span>
            <QtSelect
              value={from}
              onChange={(v) => setFrom(v as PaperCurrency)}
              options={currencyOptions}
              aria-label={t("fxFrom")}
              triggerClassName="h-8 w-full text-[12px]"
            />
          </div>
          <button
            type="button"
            className="qt-btn qt-btn-ghost mb-0 h-8 w-8 shrink-0 px-0 text-[13px]"
            aria-label={t("fxSwap")}
            onClick={() => {
              const next = swapPair(from, to);
              setFrom(next.from);
              setTo(next.to);
            }}
          >
            ⇄
          </button>
          <div className="min-w-0 space-y-1 text-[11px] text-[var(--muted)]">
            <span>{t("fxTo")}</span>
            <QtSelect
              value={to}
              onChange={(v) => setTo(v as PaperCurrency)}
              options={currencyOptions}
              aria-label={t("fxTo")}
              triggerClassName="h-8 w-full text-[12px]"
            />
          </div>
        </div>

        <label className="block space-y-1 text-[11px] text-[var(--muted)]">
          {t("fxAmount")}
          <input
            className="qt-input block h-8 w-full text-[12px] tabular-nums"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
          />
        </label>

        <p className="text-[11px] tabular-nums text-[var(--muted)]">
          {t("fxAvailable", {
            currency: from,
            balance: fromBal.toFixed(2),
          })}
        </p>

        <SubmitButton
          type="button"
          loading={busy}
          loadingLabel={t("fxSubmitting")}
          onClick={submitFx}
          className="qt-btn qt-btn-primary h-8 w-full text-[12px]"
        >
          {t("fxSubmit")}
        </SubmitButton>
      </div>

      {accountType === "margin" && borrowedBalance > 0 ? (
        <div className="space-y-2 border-t border-[var(--border)] pt-2">
          <label className="block space-y-1 text-[11px] text-[var(--muted)]">
            {t("repayAmount")}
            <input
              className="qt-input block h-8 w-full text-[12px] tabular-nums"
              value={repayAmount}
              onChange={(e) => setRepayAmount(e.target.value)}
              inputMode="decimal"
              placeholder={String(borrowedBalance)}
            />
          </label>
          <SubmitButton
            type="button"
            loading={busy}
            loadingLabel={t("fxSubmitting")}
            onClick={submitRepay}
            className="qt-btn qt-btn-ghost h-8 w-full text-[12px]"
          >
            {t("repaySubmit")}
          </SubmitButton>
        </div>
      ) : null}

      {msg ? <p className="text-[12px] text-[var(--muted)]">{msg}</p> : null}
    </div>
  );
}
