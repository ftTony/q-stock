"use client";

import { Link } from "@/i18n/routing";
import type { TradeNotifyItem } from "@/hooks/query/use-trade-notifies";
import type { TopbarAlertItem } from "@/components/layout/topbar-action-menus";

export type NotifySeg = "price" | "trade";

function tabClass(active: boolean) {
  return [
    "relative -mb-px flex h-8 flex-1 items-center justify-center text-[12px] transition-colors",
    active
      ? "font-medium text-[var(--foreground)] after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-[var(--brand-text)]"
      : "text-[var(--muted)] hover:text-[var(--foreground)]",
  ].join(" ");
}

function EmptyLine({ label }: { label: string }) {
  return (
    <p className="px-3 py-8 text-center text-[12px] text-[var(--muted)]">
      {label}
    </p>
  );
}

export function NotificationsMenuPanel({
  title,
  seg,
  onSegChange,
  priceSegLabel,
  tradeSegLabel,
  viewAllLabel,
  priceEmptyLabel,
  tradeEmptyLabel,
  statusLabel,
  gteLabel,
  lteLabel,
  kindLabel,
  sideLabel,
  recentPrice,
  tradeItems,
  onClose,
}: {
  title: string;
  seg: NotifySeg;
  onSegChange: (s: NotifySeg) => void;
  priceSegLabel: string;
  tradeSegLabel: string;
  viewAllLabel: string;
  priceEmptyLabel: string;
  tradeEmptyLabel: string;
  statusLabel: (status: "active" | "triggered" | "disabled") => string;
  gteLabel: string;
  lteLabel: string;
  kindLabel: (kind: TradeNotifyItem["kind"]) => string;
  sideLabel: (side: "buy" | "sell") => string;
  recentPrice: TopbarAlertItem[];
  tradeItems: TradeNotifyItem[];
  onClose: () => void;
}) {
  const viewAllHref = seg === "price" ? "/alerts" : "/portfolio";

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3 py-2">
        <span className="text-[13px] font-semibold text-[var(--foreground)]">
          {title}
        </span>
        <Link
          href={viewAllHref}
          className="shrink-0 text-[11px] text-[var(--muted)] hover:text-[var(--brand-text)]"
          onClick={onClose}
        >
          {viewAllLabel}
        </Link>
      </div>

      <div
        role="tablist"
        aria-label={title}
        className="flex border-b border-[var(--aw-hairline,var(--border))]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={seg === "price"}
          className={tabClass(seg === "price")}
          onClick={() => onSegChange("price")}
        >
          {priceSegLabel}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={seg === "trade"}
          className={tabClass(seg === "trade")}
          onClick={() => onSegChange("trade")}
        >
          {tradeSegLabel}
        </button>
      </div>

      {seg === "price" ? (
        recentPrice.length === 0 ? (
          <EmptyLine label={priceEmptyLabel} />
        ) : (
          <ul className="max-h-72 overflow-auto">
            {recentPrice.map((a) => (
              <li
                key={a.id}
                className="border-b border-[var(--aw-hairline,var(--border))] last:border-0"
              >
                <Link
                  href={`/alerts?symbol=${a.symbol}&assetType=${a.assetType}`}
                  className="block px-3 py-2 hover:bg-[var(--sidebar-hover)]"
                  onClick={onClose}
                >
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="font-medium tabular-nums">{a.symbol}</span>
                    <span
                      className={`text-[11px] ${
                        a.status === "triggered"
                          ? "text-[var(--down)]"
                          : "text-[var(--muted)]"
                      }`}
                    >
                      {statusLabel(a.status)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--muted)] tabular-nums">
                    {a.condition === "gte" ? gteLabel : lteLabel}{" "}
                    {a.triggerPrice}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : tradeItems.length === 0 ? (
        <EmptyLine label={tradeEmptyLabel} />
      ) : (
        <ul className="max-h-72 overflow-auto">
          {tradeItems.map((n) => (
            <li
              key={n.id}
              className="border-b border-[var(--aw-hairline,var(--border))] last:border-0"
            >
              <Link
                href="/portfolio"
                className="block px-3 py-2 hover:bg-[var(--sidebar-hover)]"
                onClick={onClose}
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium tabular-nums">{n.symbol}</span>
                  <span
                    className={`text-[11px] ${
                      n.kind === "rejected"
                        ? "text-[var(--down)]"
                        : n.kind === "filled"
                          ? "text-[var(--up)]"
                          : "text-[var(--muted)]"
                    }`}
                  >
                    {kindLabel(n.kind)}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--muted)] tabular-nums">
                  {sideLabel(n.side)} · {n.qty}
                  {n.price != null ? ` @ ${n.price}` : ""}
                  {n.kind === "rejected" && n.rejectReason
                    ? ` · ${n.rejectReason}`
                    : ""}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
