"use client";

import { useMemo } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { MarketSessionStatus } from "@/components/layout/market-session-status";
import { TopbarIndexTicker } from "@/components/layout/topbar-index-ticker";
import { useHealth } from "@/hooks/query/use-health";
import { LG_MIN, useMinWidth } from "@/hooks/use-min-width";

type ProviderId =
  | "longbridge"
  | "futu"
  | "finnhub"
  | "binance"
  | "okx"
  | "fuyao";

const PROVIDER_I18N: Record<ProviderId, string> = {
  longbridge: "providerLongbridge",
  futu: "providerFutu",
  finnhub: "providerFinnhub",
  binance: "providerBinance",
  okx: "providerOkx",
  fuyao: "providerFuyao",
};

type Props = {
  withMobileTabOffset?: boolean;
};

/** Status foot: session + indices + data source — denser than primary topbar. */
export function AppStatusFooter({ withMobileTabOffset = false }: Props) {
  const t = useTranslations("common");
  const { status: sessionStatus } = useSession();
  const health = useHealth(sessionStatus !== "loading");
  const isDesktop = useMinWidth(LG_MIN);

  const chain = useMemo(() => {
    const data = health.data;
    if (!data) return [] as ProviderId[];
    const configured = data.providers ?? {};
    const priority = (data.providerPriority ?? []).filter(
      (id): id is ProviderId =>
        id in PROVIDER_I18N && Boolean(configured[id]),
    );
    return priority.length
      ? priority
      : (Object.keys(PROVIDER_I18N) as ProviderId[]).filter(
          (id) => configured[id],
        );
  }, [health.data]);

  const labels = chain.map((id) => t(PROVIDER_I18N[id]));
  const title =
    labels.length > 0 ? `${t("dataSource")}: ${labels.join(" · ")}` : "";

  const mobileBottom = withMobileTabOffset && !isDesktop;

  return (
    <footer
      className={`sticky z-30 box-border flex h-8 shrink-0 items-center gap-1.5 border-t border-[var(--border)] bg-[var(--panel)] px-2 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] sm:px-3 ${
        mobileBottom
          ? "bottom-[calc(3.25rem+env(safe-area-inset-bottom,0px))]"
          : "bottom-0"
      }`}
    >
      <MarketSessionStatus />
      <span
        className="hidden h-3 w-px shrink-0 bg-[var(--border)] sm:block"
        aria-hidden
      />
      <div className="min-w-0 flex-1 overflow-hidden">
        <TopbarIndexTicker />
      </div>
      {labels.length > 0 ? (
        <p
          className="hidden max-w-[40%] shrink-0 truncate text-[12px] leading-none tracking-[-0.08px] text-[var(--muted)] sm:block"
          title={title}
        >
          <span className="opacity-80">{t("dataSource")}</span>
          <span className="mx-1.5 opacity-40">·</span>
          <span className="font-medium text-[var(--foreground)]">
            {labels[0]}
          </span>
          {labels.length > 1 ? (
            <span className="opacity-70"> · {labels.slice(1).join(" · ")}</span>
          ) : null}
        </p>
      ) : null}
    </footer>
  );
}
