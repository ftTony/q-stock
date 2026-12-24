"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TradePasswordDialog } from "@/components/trading/trade-password-dialog";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { fetchJson } from "@/lib/query/fetch-json";
import {
  useSetTradePassword,
  useResetTradePassword,
  useVerifyLoginPassword,
} from "@/hooks/query/use-trading";
import { queryKeys } from "@/lib/query/keys";
import {
  cacheTradePin,
  clearCachedTradePin,
  readCachedTradePin,
} from "@/lib/trading/trade-pin-cache";
import { SHELL_SETTINGS_LAZY_NAMESPACES } from "@/i18n/client-messages";

export const TRADE_PIN_CANCELLED = "TRADE_PIN_CANCELLED";

const TRADE_PIN_I18N = SHELL_SETTINGS_LAZY_NAMESPACES.filter(
  (n) => n === "tradePassword",
);

export function isTradePinCancelled(err: unknown): boolean {
  return (
    err !== null &&
    typeof err === "object" &&
    "code" in err &&
    (err as { code?: string }).code === TRADE_PIN_CANCELLED
  );
}

type GateContextValue = {
  /**
   * Wrap a trading/account write operation with the trade-password gate.
   * When a password is configured the user is prompted first; the collected
   * PIN is handed to `run` (which forwards it to the API). A wrong PIN shows
   * an inline error and re-prompts; a cancel rejects with TRADE_PIN_CANCELLED.
   */
  withPinGate: <T>(run: (pin: string) => Promise<T>) => Promise<T>;
};

const GateContext = createContext<GateContextValue | null>(null);

type QueueItem = {
  run: (pin: string) => Promise<unknown>;
  /** True when no password exists yet — collect a new one and persist it. */
  setFirst: boolean;
  resolve: (value: never) => void;
  reject: (err: unknown) => void;
};

type DialogMode = "enter" | "set" | "forgot";

type DialogProps = {
  open: boolean;
  dialogMode: DialogMode;
  busy: boolean;
  error: string | null;
  setError: (v: string | null) => void;
  setBusy: (v: boolean) => void;
  setDialogMode: (m: DialogMode) => void;
  queueRef: React.MutableRefObject<QueueItem[]>;
  pump: () => void;
  onCancel: () => void;
};

/** Localized PIN sheet — only mounted when open (LazyMerge tradePassword). */
function TradePinGateDialog({
  open,
  dialogMode,
  busy,
  error,
  setError,
  setBusy,
  setDialogMode,
  queueRef,
  pump,
  onCancel,
}: DialogProps) {
  const t = useTranslations("tradePassword");
  const setMut = useSetTradePassword();
  const resetMut = useResetTradePassword();
  const verifyMut = useVerifyLoginPassword();

  const onSubmit = useCallback(
    async (pin: string, loginPassword?: string) => {
      const item = queueRef.current[0];
      if (!item) return;
      setBusy(true);
      setError(null);
      try {
        if (item.setFirst) {
          await setMut.mutateAsync({ pin });
        } else if (dialogMode === "forgot") {
          await resetMut.mutateAsync({
            loginPassword: loginPassword ?? "",
            pin,
          });
        }
        const result = await item.run(pin);
        cacheTradePin(pin);
        queueRef.current.shift();
        item.resolve(result as never);
        pump();
      } catch (err) {
        const code = (err as Error & { code?: string }).code;
        if (code === "INVALID_TRADE_PASSWORD") {
          clearCachedTradePin();
          setBusy(false);
          setError(t("errCurrent"));
          return;
        }
        if (item.setFirst || dialogMode === "forgot") {
          setBusy(false);
          setError(
            code === "INVALID_LOGIN_PASSWORD"
              ? t("errLoginPassword")
              : t("saveFailed"),
          );
          return;
        }
        queueRef.current.shift();
        item.reject(err);
        pump();
      }
    },
    [
      queueRef,
      setBusy,
      setError,
      setMut,
      resetMut,
      dialogMode,
      pump,
      t,
    ],
  );

  return (
    <TradePasswordDialog
      open={open}
      mode={dialogMode}
      title={
        dialogMode === "set"
          ? t("setTitleDialog")
          : dialogMode === "forgot"
            ? t("forgotTitle")
            : t("title_dialog")
      }
      hint={
        dialogMode === "set"
          ? t("setHintDialog")
          : dialogMode === "forgot"
            ? t("forgotHint1")
            : t("gateHint")
      }
      step2Hint={t("forgotHint2")}
      stepLabels={[t("stepVerify"), t("stepNew"), t("stepConfirm")]}
      verifyLabel={t("nextStep")}
      prevLabel={t("prevStep")}
      nextLabel={t("nextStep")}
      doneLabel={t("done")}
      onVerifyLogin={
        dialogMode === "forgot"
          ? (lp) =>
              (async () => {
                try {
                  await verifyMut.mutateAsync(lp);
                  setError(null);
                } catch (err) {
                  const code = (err as Error & { code?: string }).code;
                  setError(
                    code === "INVALID_LOGIN_PASSWORD"
                      ? t("errLoginPassword")
                      : code === "NO_LOGIN_PASSWORD"
                        ? t("errNoLoginPassword")
                        : t("saveFailed"),
                  );
                  throw err;
                }
              })()
          : undefined
      }
      submitLabel={
        dialogMode === "set"
          ? t("setSubmit")
          : dialogMode === "forgot"
            ? t("resetSubmit")
            : t("gateSubmit")
      }
      cancelLabel={t("cancel")}
      errorLabel={t("errCurrent")}
      mismatchLabel={t("errMismatch")}
      newPinLabel={t("newPin")}
      confirmPinLabel={t("confirmPin")}
      loginPasswordLabel={t("loginPassword")}
      forgotLinkLabel={t("forgotLink")}
      onForgot={
        dialogMode === "enter"
          ? () => {
              setError(null);
              setDialogMode("forgot");
            }
          : undefined
      }
      busy={busy}
      error={error}
      onCancel={onCancel}
      onSubmit={onSubmit}
    />
  );
}

/**
 * Global gate for every trading/account **write** action.
 *
 * `tradePassword` copy loads only when the PIN sheet opens (not in shell).
 */
export function TradePinGateProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const signedIn = status === "authenticated";
  const qc = useQueryClient();

  const statusQuery = useQuery({
    queryKey: queryKeys.trading.tradePassword,
    enabled: signedIn,
    staleTime: 60_000,
    queryFn: () =>
      fetchJson<{ enabled: boolean }>("/api/trading/trade-password"),
  });

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogMode, setDialogMode] = useState<DialogMode>("enter");

  const queueRef = useRef<QueueItem[]>([]);

  useEffect(() => {
    if (statusQuery.data && !statusQuery.data.enabled) clearCachedTradePin();
  }, [statusQuery.data]);

  const resolveEnabled = useCallback(async (): Promise<boolean> => {
    if (statusQuery.data) return Boolean(statusQuery.data.enabled);
    if (!signedIn) return false;
    try {
      const data = await qc.fetchQuery({
        queryKey: queryKeys.trading.tradePassword,
        queryFn: () =>
          fetchJson<{ enabled: boolean }>("/api/trading/trade-password"),
        staleTime: 60_000,
      });
      return Boolean(data.enabled);
    } catch {
      return false;
    }
  }, [statusQuery.data, signedIn, qc]);

  const pump = useCallback(() => {
    if (queueRef.current.length > 0) {
      setDialogMode(queueRef.current[0]?.setFirst ? "set" : "enter");
      setError(null);
      setBusy(false);
      setOpen(true);
    } else {
      setOpen(false);
      setBusy(false);
      setError(null);
      setDialogMode("enter");
    }
  }, []);

  const withPinGate = useCallback(
    async <T,>(run: (pin: string) => Promise<T>): Promise<T> => {
      if (!signedIn) return run("");
      const needsPin = await resolveEnabled();
      const setFirst = !needsPin;

      if (!setFirst) {
        const cached = readCachedTradePin();
        if (cached) {
          try {
            return await run(cached);
          } catch (err) {
            if (
              (err as Error & { code?: string }).code !==
              "INVALID_TRADE_PASSWORD"
            ) {
              throw err;
            }
            clearCachedTradePin();
          }
        }
      }

      return new Promise<T>((resolve, reject) => {
        queueRef.current.push({
          run: run as (pin: string) => Promise<unknown>,
          setFirst,
          resolve: resolve as (value: never) => void,
          reject,
        });
        pump();
      });
    },
    [resolveEnabled, pump, signedIn],
  );

  const onCancel = useCallback(() => {
    const item = queueRef.current.shift();
    if (item) {
      const err = new Error("Trade password input cancelled") as Error & {
        code?: string;
      };
      err.code = TRADE_PIN_CANCELLED;
      item.reject(err);
    }
    pump();
  }, [pump]);

  const value = useMemo(() => ({ withPinGate }), [withPinGate]);

  return (
    <GateContext.Provider value={value}>
      {children}
      {open ? (
        <LazyMergeMessages namespaces={TRADE_PIN_I18N}>
          <TradePinGateDialog
            open={open}
            dialogMode={dialogMode}
            busy={busy}
            error={error}
            setError={setError}
            setBusy={setBusy}
            setDialogMode={setDialogMode}
            queueRef={queueRef}
            pump={pump}
            onCancel={onCancel}
          />
        </LazyMergeMessages>
      ) : null}
    </GateContext.Provider>
  );
}

export function useTradePinGate(): GateContextValue {
  const ctx = useContext(GateContext);
  if (!ctx) {
    throw new Error("useTradePinGate must be used within TradePinGateProvider");
  }
  return ctx;
}
