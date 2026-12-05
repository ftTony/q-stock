"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  NextIntlClientProvider,
  useLocale,
  useMessages,
  type AbstractIntlMessages,
} from "next-intl";

type LocaleLoader = () => Promise<{ default: AbstractIntlMessages }>;

function asMessagesLoader(
  load: () => Promise<{ default: unknown }>,
): LocaleLoader {
  return () =>
    load().then((mod) => ({
      default: mod.default as AbstractIntlMessages,
    }));
}

const LOCALE_LOADERS: Record<string, LocaleLoader> = {
  en: asMessagesLoader(() => import("../../../messages/en.json")),
  "zh-CN": asMessagesLoader(() => import("../../../messages/zh-CN.json")),
  "zh-TW": asMessagesLoader(() => import("../../../messages/zh-TW.json")),
  ja: asMessagesLoader(() => import("../../../messages/ja.json")),
  ko: asMessagesLoader(() => import("../../../messages/ko.json")),
  de: asMessagesLoader(() => import("../../../messages/de.json")),
  fr: asMessagesLoader(() => import("../../../messages/fr.json")),
  es: asMessagesLoader(() => import("../../../messages/es.json")),
  th: asMessagesLoader(() => import("../../../messages/th.json")),
  ms: asMessagesLoader(() => import("../../../messages/ms.json")),
};

function pick(
  all: AbstractIntlMessages,
  namespaces: readonly string[],
): AbstractIntlMessages {
  const out: AbstractIntlMessages = {};
  for (const key of namespaces) {
    const value = all[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/**
 * Defers loading selected next-intl namespaces until a panel mounts.
 * Merges into the parent provider (nested NextIntlClientProvider replaces atomically).
 */
export function LazyMergeMessages({
  namespaces,
  children,
  fallback = null,
}: {
  namespaces: readonly string[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const locale = useLocale();
  const parent = useMessages();
  const nsKey = namespaces.join(",");
  const [extra, setExtra] = useState<AbstractIntlMessages | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loader = LOCALE_LOADERS[locale] ?? LOCALE_LOADERS.en;
    void loader().then((mod) => {
      if (cancelled) return;
      setExtra(pick(mod.default, namespaces));
    });
    return () => {
      cancelled = true;
    };
    // namespaces identity via nsKey
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nsKey covers namespaces
  }, [locale, nsKey]);

  const messages = useMemo(() => {
    if (!extra) return null;
    return { ...parent, ...extra };
  }, [extra, parent]);

  if (!messages) return <>{fallback}</>;

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}
