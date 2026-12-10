"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { resolveDeskMarket } from "@/components/desk/widgets/desk-market-scope";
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

/** 时钟 — three-venue wall clocks side by side (no hero / no scope chips). */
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

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <ul className="qt-scroll min-h-0 flex-1 divide-y divide-[var(--border)] overflow-auto">
        {VENUES.map((m) => {
          const open = openFor(m);
          const selected = m === primary;
          const stamp = ready
            ? formatHms(now, MARKET_TIME_ZONES[m])
            : "--:--:--";
          return (
            <li key={m}>
              <button
                type="button"
                onClick={() => onMarket(m)}
                aria-pressed={selected}
                className={`flex w-full items-baseline gap-2 px-3 py-2.5 text-left transition hover:bg-black/[0.02] ${
                  selected ? "bg-black/[0.02]" : ""
                }`}
              >
                <span
                  className={`min-w-0 flex-1 truncate text-[12px] ${
                    selected
                      ? "font-semibold text-[var(--foreground)]"
                      : "font-medium text-[var(--muted)]"
                  }`}
                >
                  {venueLabel(m)}
                  <span className="font-normal text-[var(--muted)]">
                    {" "}
                    · {marketTimeZoneLabel(m)}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-[15px] tabular-nums tracking-tight ${
                    selected
                      ? "font-semibold text-[var(--foreground)]"
                      : "font-medium text-[var(--foreground)]"
                  }`}
                >
                  {stamp}
                </span>
                <span
                  className={`shrink-0 text-right text-[11px] font-medium ${
                    open
                      ? "text-[var(--brand-text,var(--brand))]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {open ? t("clockSessionOpen") : t("clockSessionClosed")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
