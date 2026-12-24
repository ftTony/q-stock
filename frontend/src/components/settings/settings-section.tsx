import type { ReactNode } from "react";

/**
 * Shared account-settings block: one hairline + even vertical padding.
 * Keeps Invite / MCP / Billing / AI sections from stacking too tightly.
 */
export function SettingsSection({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-[var(--aw-hairline,var(--border))] pt-4 pb-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold tracking-[-0.2px]">{title}</h2>
        {trailing ? <div className="shrink-0">{trailing}</div> : null}
      </div>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}
