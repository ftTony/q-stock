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

/** One in-flight / resolved full-locale fetch per locale (shared across panels). */
const localePromiseCache = new Map<
  string,
  Promise<AbstractIntlMessages>
>();

function loadLocaleMessages(locale: string): Promise<AbstractIntlMessages> {
  const hit = localePromiseCache.get(locale);
  if (hit) return hit;
  const loader = LOCALE_LOADERS[locale] ?? LOCALE_LOADERS.en;
  const promise = loader().then((mod) => mod.default);
  localePromiseCache.set(locale, promise);
  return promise;
}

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

function parentHasAll(
  parent: AbstractIntlMessages,
  namespaces: readonly string[],
): boolean {
  return namespaces.every((ns) => parent[ns] !== undefined);
}

/**
 * Defers loading selected next-intl namespaces until a panel mounts.
 * Merges into the parent provider (nested NextIntlClientProvider replaces atomically).
 *
 * Skips the ~150KB full-locale fetch when the parent already has every requested
 * namespace. Caches locale JSON so AI / shortcuts / SEO panels share one download.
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
  const alreadyPresent = parentHasAll(parent, namespaces);
  const [extra, setExtra] = useState<AbstractIntlMessages | null>(() =>
    alreadyPresent ? pick(parent, namespaces) : null,
  );

  useEffect(() => {
    if (alreadyPresent) {
      setExtra(pick(parent, namespaces));
      return;
    }
    let cancelled = false;
    void loadLocaleMessages(locale).then((all) => {
      if (cancelled) return;
      setExtra(pick(all, namespaces));
    });
    return () => {
      cancelled = true;
    };
    // namespaces identity via nsKey
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nsKey covers namespaces
  }, [locale, nsKey, alreadyPresent, parent]);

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
