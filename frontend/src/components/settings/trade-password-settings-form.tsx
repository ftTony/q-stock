"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SETTINGS_BTN_GHOST } from "@/components/settings/settings-btn";
import { SettingsHint } from "@/components/settings/settings-hint";
import { TradePasswordDialog } from "@/components/trading/trade-password-dialog";
import { useFlashMessage } from "@/components/settings/use-flash-message";
import {
  useDisableTradePassword,
  useResetTradePassword,
  useSetTradePassword,
  useTradePasswordStatus,
  useVerifyLoginPassword,
} from "@/hooks/query/use-trading";

type DialogKind = "set" | "change" | "disable" | "forgot" | null;

/** Settings: all trade-password actions use the stepped dialog. */
export function TradePasswordSettingsForm() {
  const t = useTranslations("tradePassword");
  const tCommon = useTranslations("common");
  const statusQuery = useTradePasswordStatus();
  const setMut = useSetTradePassword();
  const disableMut = useDisableTradePassword();
  const resetMut = useResetTradePassword();
  const verifyMut = useVerifyLoginPassword();
  const { message, messageKind, flash } = useFlashMessage();

  const enabled = Boolean(statusQuery.data?.enabled);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const ready = statusQuery.data != null;
  const dialogBusy =
    setMut.isPending || disableMut.isPending || resetMut.isPending;

  function openDialog(kind: Exclude<DialogKind, null>) {
    setDialogError(null);
    setDialog(kind);
  }

  function closeDialog() {
    if (dialogBusy) return;
    setDialog(null);
    setDialogError(null);
  }

  function failMessage(err: unknown, fallback: string) {
    return err instanceof Error ? err.message : fallback;
  }

  async function onSetSubmit(nextPin: string) {
    setDialogError(null);
    try {
      await setMut.mutateAsync({ pin: nextPin });
      setDialog(null);
      flash("ok", t("created"));
    } catch (err) {
      setDialogError(failMessage(err, t("saveFailed")));
    }
  }

  async function onChangeSubmit(nextPin: string, currentPin?: string) {
    setDialogError(null);
    try {
      await setMut.mutateAsync({
        pin: nextPin,
        currentPin: currentPin ?? "",
      });
      setDialog(null);
      flash("ok", t("changed"));
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      setDialogError(
        code === "INVALID_CURRENT_PIN"
          ? t("errCurrent")
          : failMessage(err, t("saveFailed")),
      );
    }
  }

  async function onDisableSubmit(pin: string) {
    setDialogError(null);
    try {
      await disableMut.mutateAsync(pin);
      setDialog(null);
      flash("ok", t("disabled"));
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      setDialogError(
        code === "INVALID_CURRENT_PIN" || code === "INVALID_TRADE_PASSWORD"
          ? t("errCurrent")
          : failMessage(err, t("saveFailed")),
      );
    }
  }

  async function onVerifyLogin(loginPassword: string) {
    setDialogError(null);
    try {
      await verifyMut.mutateAsync(loginPassword);
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      setDialogError(
        code === "INVALID_LOGIN_PASSWORD"
          ? t("errLoginPassword")
          : code === "NO_LOGIN_PASSWORD"
            ? t("errNoLoginPassword")
            : failMessage(err, t("saveFailed")),
      );
      throw err;
    }
  }

  async function onForgotSubmit(nextPin: string, loginPassword?: string) {
    setDialogError(null);
    try {
      await resetMut.mutateAsync({
        loginPassword: loginPassword ?? "",
        pin: nextPin,
      });
      setDialog(null);
      flash("ok", t("resetDone"));
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      setDialogError(
        code === "INVALID_LOGIN_PASSWORD"
          ? t("errLoginPassword")
          : failMessage(err, t("saveFailed")),
      );
    }
  }

  return (
    <section className="border-t border-[var(--aw-hairline,var(--border))] pt-4">
      <div className="pb-1">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold tracking-[-0.2px]">
            {t("title")}
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 text-[12px] ${
              enabled ? "text-[var(--up)]" : "text-[var(--muted)]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                enabled ? "bg-[var(--up)]" : "bg-[var(--muted)]"
              }`}
            />
            {enabled ? t("statusOn") : t("statusOff")}
          </span>
        </div>
        <SettingsHint className="mt-2">{t("subtitle")}</SettingsHint>
      </div>

      {!ready ? (
        <p className="aw-caption py-2">{tCommon("loading")}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {enabled ? (
            <>
              <button
                type="button"
                onClick={() => openDialog("change")}
                className={SETTINGS_BTN_GHOST}
              >
                {t("change")}
              </button>
              <button
                type="button"
                onClick={() => openDialog("disable")}
                className={SETTINGS_BTN_GHOST}
              >
                {t("disable")}
              </button>
              <button
                type="button"
                onClick={() => openDialog("forgot")}
                className="text-[12px] text-[var(--muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline"
              >
                {t("forgotLink")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openDialog("set")}
              className={SETTINGS_BTN_GHOST}
            >
              {t("set")}
            </button>
          )}
        </div>
      )}

      {message && dialog === null ? (
        <p
          className={`pt-2 text-[12px] ${
            messageKind === "error"
              ? "text-[var(--danger)]"
              : "text-[var(--muted)]"
          }`}
        >
          {message}
        </p>
      ) : null}

      <TradePasswordDialog
        open={dialog === "set"}
        mode="set"
        title={t("setTitleDialog")}
        hint={t("setHintDialog")}
        step2Hint={t("forgotHint2")}
        stepLabels={[t("stepNew"), t("stepConfirm")]}
        prevLabel={t("prevStep")}
        nextLabel={t("nextStep")}
        doneLabel={t("done")}
        submitLabel={t("setSubmit")}
        cancelLabel={t("cancel")}
        errorLabel={t("saveFailed")}
        mismatchLabel={t("errMismatch")}
        newPinLabel={t("newPin")}
        confirmPinLabel={t("confirmPin")}
        confirmAriaLabel={t("confirmPin")}
        busy={setMut.isPending}
        error={dialogError}
        onCancel={closeDialog}
        onSubmit={(nextPin) => void onSetSubmit(nextPin)}
      />

      <TradePasswordDialog
        open={dialog === "change"}
        mode="change"
        title={t("change")}
        hint={t("gateHint")}
        step2Hint={t("forgotHint2")}
        stepLabels={[t("currentPin"), t("stepNew"), t("stepConfirm")]}
        prevLabel={t("prevStep")}
        nextLabel={t("nextStep")}
        doneLabel={t("done")}
        submitLabel={t("saveAction")}
        cancelLabel={t("cancel")}
        errorLabel={t("saveFailed")}
        mismatchLabel={t("errMismatch")}
        currentPinLabel={t("currentPin")}
        newPinLabel={t("newPin")}
        confirmPinLabel={t("confirmPin")}
        confirmAriaLabel={t("confirmPin")}
        busy={setMut.isPending}
        error={dialogError}
        onCancel={closeDialog}
        onSubmit={(nextPin, currentPin) =>
          void onChangeSubmit(nextPin, currentPin)
        }
      />

      <TradePasswordDialog
        open={dialog === "disable"}
        mode="enter"
        title={t("disable")}
        hint={t("gateHint")}
        submitLabel={t("disableConfirm")}
        cancelLabel={t("cancel")}
        errorLabel={t("saveFailed")}
        forgotLinkLabel={t("forgotLink")}
        onForgot={() => openDialog("forgot")}
        busy={disableMut.isPending}
        error={dialogError}
        onCancel={closeDialog}
        onSubmit={(pin) => void onDisableSubmit(pin)}
      />

      <TradePasswordDialog
        open={dialog === "forgot"}
        mode="forgot"
        title={t("forgotTitle")}
        hint={t("forgotHint1")}
        step2Hint={t("forgotHint2")}
        stepLabels={[t("stepVerify"), t("stepNew"), t("stepConfirm")]}
        verifyLabel={t("nextStep")}
        prevLabel={t("prevStep")}
        nextLabel={t("nextStep")}
        doneLabel={t("done")}
        onVerifyLogin={(lp) => onVerifyLogin(lp)}
        submitLabel={t("resetSubmit")}
        cancelLabel={t("cancel")}
        errorLabel={t("saveFailed")}
        mismatchLabel={t("errMismatch")}
        newPinLabel={t("newPin")}
        confirmPinLabel={t("confirmPin")}
        confirmAriaLabel={t("confirmPin")}
        loginPasswordLabel={t("loginPassword")}
        busy={resetMut.isPending}
        error={dialogError}
        onCancel={closeDialog}
        onSubmit={(nextPin, loginPassword) =>
          void onForgotSubmit(nextPin, loginPassword)
        }
      />
    </section>
  );
}
