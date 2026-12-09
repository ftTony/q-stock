"use client";

import { useTranslations } from "next-intl";
import { prefetchSettingsModal } from "@/components/layout/shell-ui-prefetch";
import { useSettingsModalOptional } from "@/components/settings/settings-modal-context";

/** H5-only compact CTA for the empty slot right of the index ticker. */
export function MobileMarketCredentialsButton() {
  const t = useTranslations("settings");
  const settingsModal = useSettingsModalOptional();
  const fullLabel = t("credsPromptAction");
  const shortLabel = t.has("credsPromptActionShort")
    ? t("credsPromptActionShort")
    : fullLabel;

  return (
    <button
      type="button"
      title={fullLabel}
      aria-label={fullLabel}
      className="qt-btn qt-btn-primary h-6 max-w-[2.75rem] shrink-0 truncate rounded-none px-1 text-[10px] font-medium leading-none shadow-none lg:hidden"
      onMouseEnter={() => {
        void prefetchSettingsModal();
      }}
      onFocus={() => {
        void prefetchSettingsModal();
      }}
      onClick={() => settingsModal.openSettings({ setupKeys: true })}
    >
      {shortLabel}
    </button>
  );
}
