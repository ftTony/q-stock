import type { ChangeColorScheme } from "@/stores/preference-store";

const SCHEME_COLORS: Record<
  ChangeColorScheme,
  { up: string; down: string }
> = {
  cn: { up: "#e11d48", down: "#16a34a" },
  us: { up: "#22c55e", down: "#f87171" },
};

type Props = {
  scheme: ChangeColorScheme;
  className?: string;
};

/** Compact ▲▼ pair — distinguishes 红涨 / 绿涨 without relying on copy alone. */
export function ChangeColorSchemeIcon({ scheme, className = "" }: Props) {
  const { up, down } = SCHEME_COLORS[scheme];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-px text-[10px] leading-none ${className}`.trim()}
      aria-hidden
    >
      <span className="font-semibold" style={{ color: up }}>
        ▲
      </span>
      <span className="font-semibold" style={{ color: down }}>
        ▼
      </span>
    </span>
  );
}
