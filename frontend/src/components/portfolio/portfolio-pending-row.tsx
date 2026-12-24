"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useMoneyFormatter } from "@/lib/use-number-format";
import type { PaperOrder } from "@/components/portfolio/types";

const td = "py-2.5 pr-3 text-[13px] tabular-nums text-[var(--foreground)]";
const inputCls =
  "qt-input h-7 w-[5.25rem] max-w-full shrink-0 px-1.5 text-[13px] tabular-nums";

type AmendDraft = { qty: string; price: string };

type ModifyPatch = {
  id: string;
  qty: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
};

/** Portfolio pending row — amend qty / limit|stop; cancel. Mirrors Trade Desk semantics. */
export function PortfolioPendingRow({
  order,
  busy,
  onCancel,
  onModify,
}: {
  order: PaperOrder;
  busy?: boolean;
  onCancel: (id: string) => void;
  onModify: (patch: ModifyPatch) => Promise<void>;
}) {
  const t = useTranslations("trading");
  const money = useMoneyFormatter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<AmendDraft>({ qty: "", price: "" });
  const [err, setErr] = useState<string | null>(null);

  const pxLabel =
    order.limitPrice != null
      ? `$${money(order.limitPrice)}`
      : order.stopPrice != null
        ? `stop $${money(order.stopPrice)}`
        : "—";
  const canAmendPrice = order.type === "limit" || order.type === "stop";

  function startEdit() {
    setErr(null);
    setDraft({
      qty: String(order.qty),
      price: String(
        order.type === "limit"
          ? (order.limitPrice ?? "")
          : order.type === "stop"
            ? (order.stopPrice ?? "")
            : "",
      ),
    });
    setEditing(true);
  }

  async function save() {
    const qty = Number(draft.qty);
    if (!(qty > 0)) {
      setErr(t("errInvalidQty"));
      return;
    }
    const body: ModifyPatch = { id: order.id, qty };
    if (order.type === "limit") {
      const limitPrice = Number(draft.price);
      if (!(limitPrice > 0)) {
        setErr(t("errInvalidLimit"));
        return;
      }
      body.limitPrice = limitPrice;
    }
    if (order.type === "stop") {
      const stopPrice = Number(draft.price);
      if (!(stopPrice > 0)) {
        setErr(t("errInvalidStop"));
        return;
      }
      body.stopPrice = stopPrice;
    }
    try {
      setErr(null);
      await onModify(body);
      setEditing(false);
    } catch {
      setErr(t("deskModifyFailed"));
    }
  }

  return (
    <>
      <tr className="border-b border-[var(--border)]/70 last:border-0">
        <td className={`${td} font-medium`}>
          <Link
            href={`/symbol/${order.assetType}/${order.symbol}`}
            className="hover:text-[var(--brand-text)]"
            style={{ color: "inherit" }}
          >
            {order.symbol}
          </Link>
        </td>
        <td
          className={`${td} font-medium ${
            order.side === "buy" ? "!text-[var(--up)]" : "!text-[var(--down)]"
          }`}
        >
          {t(order.side)}
        </td>
        <td className={td}>{t(order.type)}</td>
        <td className={td}>
          {editing ? (
            <input
              type="number"
              min="0"
              step="any"
              value={draft.qty}
              onChange={(e) => setDraft((d) => ({ ...d, qty: e.target.value }))}
              className={inputCls}
              disabled={busy}
            />
          ) : (
            order.qty
          )}
        </td>
        <td className={td}>
          {editing && canAmendPrice ? (
            <input
              type="number"
              min="0"
              step="any"
              value={draft.price}
              onChange={(e) =>
                setDraft((d) => ({ ...d, price: e.target.value }))
              }
              className={inputCls}
              disabled={busy}
            />
          ) : (
            pxLabel
          )}
        </td>
        <td className={`${td} pr-0 text-right`}>
          <div className="inline-flex items-center justify-end gap-2">
            {editing ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void save()}
                  className="text-[13px] font-medium hover:underline disabled:opacity-50"
                  style={{ color: "var(--brand-text)" }}
                >
                  {t("deskModifySave")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setErr(null);
                  }}
                  className="text-[13px] text-[var(--muted)] hover:underline disabled:opacity-50"
                >
                  {t("deskModifyDiscard")}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={startEdit}
                  className="text-[13px] hover:underline disabled:opacity-50"
                  style={{ color: "var(--brand-text)" }}
                >
                  {t("deskModify")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onCancel(order.id)}
                  className="text-[13px] text-[var(--muted)] hover:text-[var(--down)] hover:underline disabled:opacity-50"
                >
                  {t("cancel")}
                </button>
              </>
            )}
          </div>
        </td>
      </tr>
      {err ? (
        <tr>
          <td colSpan={6} className="pb-2 text-[11px] text-[var(--down)]">
            {err}
          </td>
        </tr>
      ) : null}
    </>
  );
}
