"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import {
  SettingsModalProvider,
  useSettingsModal,
} from "@/components/settings/settings-modal-context";
import {
  LoginModalProvider,
  useLoginModal,
  useLoginModalStore,
} from "@/components/auth/login-modal-context";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import {
  prefetchLoginModal,
  prefetchSettingsModal,
} from "@/components/layout/shell-ui-prefetch";
import {
  SHELL_AUTH_LAZY_NAMESPACES,
  SHELL_SETTINGS_LAZY_NAMESPACES,
} from "@/i18n/client-messages";

const SettingsModal = dynamic(
  () =>
    prefetchSettingsModal().then((m) => ({
      default: m.SettingsModal,
    })),
  { ssr: false },
);

const LoginModal = dynamic(
  () =>
    prefetchLoginModal().then((m) => ({
      default: m.LoginModal,
    })),
  { ssr: false },
);

function SettingsModalBridge() {
  const { open, setupKeys, section, closeSettings } = useSettingsModal();
  if (!open) return null;
  return (
    <LazyMergeMessages namespaces={SHELL_SETTINGS_LAZY_NAMESPACES}>
      <SettingsModal
        open={open}
        setupKeys={setupKeys}
        initialSection={section}
        onClose={closeSettings}
        onSetupKeysDone={closeSettings}
      />
    </LazyMergeMessages>
  );
}

function LoginModalBridge() {
  const { open, closeLogin } = useLoginModal();
  const setHostMounted = useLoginModalStore((s) => s.setHostMounted);
  useEffect(() => {
    setHostMounted(true);
    return () => setHostMounted(false);
  }, [setHostMounted]);
  if (!open) return null;
  return (
    <LazyMergeMessages namespaces={SHELL_AUTH_LAZY_NAMESPACES}>
      <LoginModal open={open} onClose={closeLogin} />
    </LazyMergeMessages>
  );
}

/** Providers + lazy modals for MainAppShell (settings + login). */
export function SettingsModalHost({ children }: { children: React.ReactNode }) {
  return (
    <LoginModalProvider>
      <SettingsModalProvider>
        {children}
        <SettingsModalBridge />
        <LoginModalBridge />
      </SettingsModalProvider>
    </LoginModalProvider>
  );
}
