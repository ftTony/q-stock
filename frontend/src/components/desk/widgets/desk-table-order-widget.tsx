"use client";

import { useCallback, useMemo, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import { DeskTextAction } from "@/components/desk/desk-chrome";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  isTradePinCancelled,
  useTradePinGate,
} from "@/components/trading/trade-pin-gate";
import { usePlaceOrder } from "@/hooks/query/use-trading";
import { tradingErrorMessage } from "@/lib/trading/order-error-message";
import type { AssetType } from "@/lib/types";
import {
  createTableOrderRow,
  DESK_TABLE_ORDER_ROW_CAP,
  isParsedTableOrderRow,
  parseTableOrderRow,
  type DeskTableOrderRow,
  type TableOrderKind,
  type TableOrderSide,
} from "@/components/desk/widgets/desk-table-order-model";

/** 表格下单 MVP — multi-row paper orders, sequential submit, row-cap for small host. */
export function DeskTableOrderWidget() {
  const t = useTranslations("desk");
  const tTrade = useTranslations("trading");
  const { status } = useSession();
  const placeOrder = usePlaceOrder();
  const { withPinGate } = useTradePinGate();
  const [rows, setRows] = useState<DeskTableOrderRow[]>(() => [
    createTableOrderRow(),
    createTableOrderRow(),
  ]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const patchRow = useCallback(
    (id: string, patch: Partial<DeskTableOrderRow>) => {
      setRows((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, ...patch, status: "idle", message: undefined }
            : r,
        ),
      );
    },
    [],
  );

  const addRow = useCallback(() => {
    setRows((prev) =>
      prev.length >= DESK_TABLE_ORDER_ROW_CAP
        ? prev
        : [...prev, createTableOrderRow()],
    );
  }, []);

  const removeRow = useCallback((id: string) => {
    setRows((prev) =>
      prev.length <= 1 ? prev : prev.filter((r) => r.id !== id),
    );
  }, []);

  const parsed = useMemo(() => rows.map(parseTableOrderRow), [rows]);
  const valid = useMemo(
    () => parsed.filter(isParsedTableOrderRow),
    [parsed],
  );

  const requestSubmit = useCallback(() => {
    setBanner(null);
    if (valid.length === 0) {
      setBanner(t("tableOrderNeedRows"));
      setRows((prev) =>
        prev.map((r) => {
          const p = parseTableOrderRow(r);
          if ("error" in p) {
            return {
              ...r,
              status: "err",
              message: t(
                p.error === "emptySymbol"
                  ? "tableOrderErrSymbol"
                  : p.error === "badQty"
                    ? "tableOrderErrQty"
                    : "tableOrderErrPrice",
              ),
            };
          }
          return r;
        }),
      );
      return;
    }
    setConfirmOpen(true);
  }, [t, valid.length]);

  const runSubmit = useCallback(async () => {
    setBusy(true);
    setBanner(null);
    let okN = 0;
    let failN = 0;
    try {
      await withPinGate(async (pin) => {
        for (const item of valid) {
          try {
            const body: Record<string, unknown> = {
              accountType: "cash",
              symbol: item.symbol,
              assetType: item.assetType,
              side: item.side,
              type: item.type,
              qty: item.qty,
              emotionTags: [],
              invalidationNote: null,
              strategyId: null,
              // Stable per row so confirm/PIN/retry cannot double-place.
              clientRequestId: `desk-${item.id}`,
            };
            if (item.type === "limit") body.limitPrice = item.limitPrice;
            if (pin) body.tradePin = pin;
            await placeOrder.mutateAsync(body);
            okN += 1;
            setRows((prev) =>
              prev.map((r) =>
                r.id === item.id
                  ? { ...r, status: "ok", message: t("tableOrderRowOk") }
                  : r,
              ),
            );
          } catch (err) {
            failN += 1;
            setRows((prev) =>
              prev.map((r) =>
                r.id === item.id
                  ? {
                      ...r,
                      status: "err",
                      message: tradingErrorMessage(err, tTrade),
                    }
                  : r,
              ),
            );
          }
        }
      });
      setBanner(
        t("tableOrderDone", { ok: okN, fail: failN, total: valid.length }),
      );
      setConfirmOpen(false);
    } catch (err) {
      if (!isTradePinCancelled(err)) {
        setBanner(tradingErrorMessage(err, tTrade));
      }
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  }, [placeOrder, t, tTrade, valid, withPinGate]);

  if (status === "loading") {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="flex h-full items-center justify-center p-3">
        <AuthLoginGate compact title={t("tradeLogin")} />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="qt-scroll min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[36rem] text-[12px]">
          <thead className="sticky top-0 bg-[var(--panel)]">
            <tr className="border-b border-[var(--border)] text-left text-[10px] text-[var(--muted)]">
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColSymbol")}</th>
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColMarket")}</th>
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColSide")}</th>
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColType")}</th>
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColQty")}</th>
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColPrice")}</th>
              <th className="px-2 py-1.5 font-medium">{t("tableOrderColStatus")}</th>
              <th className="w-8 px-1 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-[var(--border)]/70 last:border-0"
              >
                <td className="px-2 py-1">
                  <input
                    value={row.symbol}
                    onChange={(e) =>
                      patchRow(row.id, { symbol: e.target.value.toUpperCase() })
                    }
                    placeholder="AAPL"
                    className="qt-input h-7 w-full min-w-[4.5rem] rounded-none px-1.5 text-[12px] uppercase"
                    disabled={busy}
                  />
                </td>
                <td className="px-2 py-1">
                  <select
                    value={row.assetType}
                    onChange={(e) =>
                      patchRow(row.id, {
                        assetType: e.target.value as AssetType,
                      })
                    }
                    className="qt-input h-7 rounded-none px-1 text-[11px]"
                    disabled={busy}
                  >
                    <option value="stock">US</option>
                    <option value="hk">HK</option>
                    <option value="cn">CN</option>
                    <option value="crypto">Crypto</option>
                  </select>
                </td>
                <td className="px-2 py-1">
                  <select
                    value={row.side}
                    onChange={(e) =>
                      patchRow(row.id, {
                        side: e.target.value as TableOrderSide,
                      })
                    }
                    className={`qt-input h-7 rounded-none px-1 text-[11px] font-medium ${
                      row.side === "buy"
                        ? "text-[var(--up)]"
                        : "text-[var(--down)]"
                    }`}
                    disabled={busy}
                  >
                    <option value="buy">{tTrade("buy")}</option>
                    <option value="sell">{tTrade("sell")}</option>
                  </select>
                </td>
                <td className="px-2 py-1">
                  <select
                    value={row.type}
                    onChange={(e) =>
                      patchRow(row.id, {
                        type: e.target.value as TableOrderKind,
                      })
                    }
                    className="qt-input h-7 rounded-none px-1 text-[11px]"
                    disabled={busy}
                  >
                    <option value="market">{tTrade("marketShort")}</option>
                    <option value="limit">{tTrade("limitShort")}</option>
                  </select>
                </td>
                <td className="px-2 py-1">
                  <input
                    value={row.qty}
                    onChange={(e) => patchRow(row.id, { qty: e.target.value })}
                    inputMode="decimal"
                    className="qt-input h-7 w-16 rounded-none px-1.5 text-right text-[12px] tabular-nums"
                    disabled={busy}
                  />
                </td>
                <td className="px-2 py-1">
                  <input
                    value={row.limitPrice}
                    onChange={(e) =>
                      patchRow(row.id, { limitPrice: e.target.value })
                    }
                    inputMode="decimal"
                    placeholder={row.type === "market" ? "—" : "0.00"}
                    disabled={busy || row.type === "market"}
                    className="qt-input h-7 w-20 rounded-none px-1.5 text-right text-[12px] tabular-nums disabled:opacity-40"
                  />
                </td>
                <td className="max-w-[7rem] truncate px-2 py-1 text-[10px]">
                  {row.status === "ok" ? (
                    <span className="text-[var(--up)]">{row.message}</span>
                  ) : row.status === "err" ? (
                    <span className="text-[var(--down)]" title={row.message}>
                      {row.message}
                    </span>
                  ) : (
                    <span className="text-[var(--muted)]">—</span>
                  )}
                </td>
                <td className="px-1 py-1">
                  <button
                    type="button"
                    aria-label={t("tableOrderRemoveRow")}
                    onClick={() => removeRow(row.id)}
                    disabled={busy || rows.length <= 1}
                    className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] transition hover:text-[var(--foreground)] disabled:opacity-30"
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex shrink-0 items-center gap-1 border-t border-[var(--border)] px-2 py-1">
        <DeskTextAction
          onClick={addRow}
          disabled={busy || rows.length >= DESK_TABLE_ORDER_ROW_CAP}
        >
          {t("tableOrderAddRow")}
        </DeskTextAction>
        <span
          className="min-w-0 flex-1 truncate text-[10px] text-[var(--muted)]"
          title={t("tableOrderHint", { cap: DESK_TABLE_ORDER_ROW_CAP })}
        >
          {banner ?? t("tableOrderReady", { n: valid.length })}
        </span>
        <button
          type="button"
          onClick={requestSubmit}
          disabled={busy}
          title={t("tableOrderHint", { cap: DESK_TABLE_ORDER_ROW_CAP })}
          className="inline-flex h-7 items-center px-2 text-[12px] font-semibold text-[var(--brand-text)] transition hover:bg-[color-mix(in_srgb,var(--brand-focus)_10%,transparent)] disabled:opacity-40"
        >
          {busy ? t("tableOrderSubmitting") : t("tableOrderSubmit")}
        </button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={t("tableOrderConfirmTitle")}
        description={t("tableOrderConfirmBody", { n: valid.length })}
        cancelLabel={t("cancel")}
        confirmLabel={t("confirm")}
        busy={busy}
        onCancel={() => {
          if (!busy) setConfirmOpen(false);
        }}
        onConfirm={() => void runSubmit()}
      />
    </div>
  );
}
