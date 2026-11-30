/**
 * Order-confirm summary for the confirm dialog (Web + H5).
 * Full-bleed hairlines + one money figure — no nested cards.
 */

export type OrderDetailRow = {
  label: string;
  value: string;
  /** Hero rows are pulled out of the detail list and rendered prominently. */
  kind?: "symbol" | "side" | "amount";
};

export function OrderConfirmDetails({
  rows,
  side = "buy",
}: {
  rows: OrderDetailRow[];
  side?: "buy" | "sell";
}) {
  const symbolRow = rows.find((r) => r.kind === "symbol");
  const sideRow = rows.find((r) => r.kind === "side");
  const amountRow = rows.find((r) => r.kind === "amount");
  const metaRows = rows.filter(
    (r) => r.kind !== "symbol" && r.kind !== "side" && r.kind !== "amount",
  );

  // CN convention: rising = red (buy), falling = green (sell).
  const accent = side === "buy" ? "var(--up)" : "var(--down)";

  const symbolText = symbolRow?.value ?? "";
  const sep = symbolText.indexOf(" · ");
  const name = sep >= 0 ? symbolText.slice(0, sep) : symbolText;
  const code = sep >= 0 ? symbolText.slice(sep + 3) : "";

  return (
    <div>
      <div className="px-5 pt-3.5 pb-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {sideRow ? (
            <span
              className="shrink-0 text-[14px] font-semibold leading-tight"
              style={{ color: accent }}
            >
              {sideRow.value}
            </span>
          ) : null}
          <span className="text-[15px] font-semibold leading-tight tracking-[-0.01em] text-[var(--foreground)]">
            {name}
          </span>
          {code ? (
            <span className="text-[12px] tabular-nums text-[var(--muted)]">
              {code}
            </span>
          ) : null}
        </div>

        {amountRow ? (
          <div className="mt-3">
            <div className="text-[11px] leading-none text-[var(--muted)]">
              {amountRow.label}
            </div>
            <div className="mt-1.5 text-[24px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-[var(--foreground)]">
              {amountRow.value}
            </div>
          </div>
        ) : null}
      </div>

      {metaRows.length > 0 ? (
        <dl className="border-t border-[var(--aw-hairline,var(--border))]">
          {metaRows.map((r) => (
            <div
              key={r.label}
              className="flex h-10 items-center justify-between gap-4 border-b border-[var(--aw-hairline,var(--border))] px-5 last:border-b-0"
            >
              <dt className="shrink-0 text-[13px] text-[var(--muted)]">
                {r.label}
              </dt>
              <dd className="min-w-0 truncate text-right text-[13px] font-medium tabular-nums text-[var(--foreground)]">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
