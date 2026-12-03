"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  DeskMarketScope,
  resolveDeskMarket,
} from "@/components/desk/widgets/desk-market-scope";
import { useMounted } from "@/hooks/use-mounted";
import {
  MARKET_TIME_ZONES,
  marketTimeZoneLabel,
} from "@/lib/format-number";
import { getEquitySession } from "@/lib/market/session";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = { widget: DeskWidget };

type Venue = Exclude<AssetType, "crypto">;

const VENUES: Venue[] = ["stock", "hk", "cn"];

function formatHms(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("hour")}:${get("minute")}:${get("second")}`;
}

/** 时钟 — venue wall clocks + session open/closed (no holiday calendar). */
export function DeskClockWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const ready = useMounted();
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const primary = resolveDeskMarket(widget.assetType);
  const [now, setNow] = useState(() => new Date());
  const [session, setSession] = useState(() => getEquitySession());

  useEffect(() => {
    const id = window.setInterval(() => {
      const n = new Date();
      setNow(n);
      setSession(getEquitySession(n));
    }, 1_000);
    return () => window.clearInterval(id);
  }, []);

  const onMarket = useCallback(
    (next: Venue) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  const openFor = (m: Venue) =>
    m === "stock" ? session.usOpen : m === "hk" ? session.hkOpen : session.cnOpen;

  const venueLabel = (m: Venue) =>
    m === "stock" ? t("clockUs") : m === "hk" ? t("clockHk") : t("clockCn");

  const primaryStamp = ready
    ? formatHms(now, MARKET_TIME_ZONES[primary])
    : "--:--:--";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={primary} onChange={onMarket} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-3 py-3">
        <div className="text-center">
          <div className="text-[11px] font-medium text-[var(--muted)]">
            {venueLabel(primary)} · {marketTimeZoneLabel(primary)}
          </div>
          <div className="mt-1 font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[var(--foreground)]">
            {primaryStamp}
          </div>
          <div
            className={`mt-1.5 text-[11px] font-medium ${
              openFor(primary) ? "text-[var(--brand-text)]" : "text-[var(--muted)]"
            }`}
          >
            {openFor(primary) ? t("clockSessionOpen") : t("clockSessionClosed")}
          </div>
        </div>
        <ul className="w-full max-w-[16rem] divide-y divide-[var(--border)] border border-[var(--border)]">
          {VENUES.map((m) => {
            const open = openFor(m);
            const stamp = ready ? formatHms(now, MARKET_TIME_ZONES[m]) : "--:--:--";
            return (
              <li key={m}>
                <button
                  type="button"
                  onClick={() => onMarket(m)}
                  className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition hover:bg-black/[0.03] ${
                    m === primary
                      ? "bg-[color-mix(in_srgb,var(--brand-focus)_10%,transparent)]"
                      : ""
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      open ? "bg-[var(--brand)]" : "bg-[var(--muted)]"
                    }`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-[11px] text-[var(--muted)]">
                    {venueLabel(m)}
                  </span>
                  <span className="font-mono text-[12px] tabular-nums text-[var(--foreground)]">
                    {stamp}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
