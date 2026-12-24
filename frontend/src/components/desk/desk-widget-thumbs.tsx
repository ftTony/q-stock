import type { DeskWidgetType } from "@/lib/desk/types";

/** Tiny CSS wireframes for toolbox cards — no images, terminal density. */
export function DeskWidgetThumb({
  type,
  muted = false,
}: {
  type: DeskWidgetType;
  muted?: boolean;
}) {
  const ink = muted
    ? "bg-[color-mix(in_srgb,var(--muted)_28%,transparent)]"
    : "bg-[color-mix(in_srgb,var(--foreground)_18%,transparent)]";
  const accent = muted
    ? "bg-[color-mix(in_srgb,var(--muted)_40%,transparent)]"
    : "bg-[color-mix(in_srgb,var(--brand-focus)_45%,transparent)]";

  return (
    <div
      className="relative h-[4.25rem] w-full overflow-hidden border border-[var(--border)] bg-[var(--background)] p-1.5"
      aria-hidden
    >
      {type === "chart" ? (
        <svg viewBox="0 0 64 40" className="h-full w-full" fill="none">
          <path
            d="M2 32 L14 22 L24 26 L36 12 L48 18 L62 8"
            stroke="var(--brand-focus)"
            strokeWidth="1.6"
            strokeOpacity={muted ? 0.35 : 0.85}
            strokeLinejoin="round"
          />
          <path
            d="M2 36 H62"
            stroke="var(--border)"
            strokeWidth="1"
          />
        </svg>
      ) : type === "quote" ? (
        <div className="flex h-full flex-col justify-between gap-1">
          <div className={`h-2 w-10 ${accent}`} />
          <div className={`h-3 w-16 ${ink}`} />
          <div className="grid grid-cols-2 gap-1">
            <div className={`h-1.5 ${ink}`} />
            <div className={`h-1.5 ${ink}`} />
            <div className={`h-1.5 ${ink}`} />
            <div className={`h-1.5 ${ink}`} />
          </div>
        </div>
      ) : type === "timesales" ? (
        <div className="flex h-full flex-col justify-center gap-1">
          {[1, 0.85, 0.7, 0.55].map((o, i) => (
            <div key={i} className="flex gap-1 opacity-[var(--o)]" style={{ ["--o" as string]: o }}>
              <div className={`h-1.5 w-8 ${ink}`} />
              <div className={`h-1.5 flex-1 ${ink}`} />
            </div>
          ))}
        </div>
      ) : type === "orderbook" ? (
        <div className="grid h-full grid-cols-2 gap-1">
          <div className="flex flex-col justify-end gap-0.5">
            {[3, 5, 4, 6].map((w, i) => (
              <div
                key={i}
                className="ml-auto h-1.5 bg-[color-mix(in_srgb,var(--down)_40%,transparent)]"
                style={{ width: `${w * 10}%` }}
              />
            ))}
          </div>
          <div className="flex flex-col justify-end gap-0.5">
            {[6, 4, 5, 3].map((w, i) => (
              <div
                key={i}
                className="h-1.5 bg-[color-mix(in_srgb,var(--up)_40%,transparent)]"
                style={{ width: `${w * 10}%` }}
              />
            ))}
          </div>
        </div>
      ) : type === "options" ? (
        <div className="grid h-full grid-cols-3 gap-0.5">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className={`h-full min-h-[0.55rem] ${ink}`} />
          ))}
        </div>
      ) : type === "fundamentals" ? (
        <div className="flex h-full items-end gap-1 px-1 pb-0.5">
          {[40, 65, 50, 80, 55].map((h, i) => (
            <div
              key={i}
              className={`flex-1 ${accent}`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      ) : type === "funds" ? (
        <div className="flex h-full items-center justify-center">
          <div
            className="h-10 w-10 rounded-full border-[3px] border-[var(--border)]"
            style={{
              borderTopColor: muted
                ? "color-mix(in srgb, var(--muted) 50%, transparent)"
                : "var(--brand-focus)",
              borderRightColor: muted
                ? "color-mix(in srgb, var(--muted) 35%, transparent)"
                : "color-mix(in srgb, var(--up) 55%, transparent)",
            }}
          />
        </div>
      ) : type === "watchlist" || type === "quote-list" || type === "sector-list" ? (
        <div className="flex h-full flex-col gap-1">
          {type === "watchlist" ? (
            <div
              className="mb-0.5 h-2 w-2"
              style={{
                background: muted
                  ? "color-mix(in srgb, var(--muted) 40%, transparent)"
                  : "color-mix(in srgb, #ec4899 55%, transparent)",
              }}
            />
          ) : null}
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-1">
              <div className={`h-1.5 w-8 ${ink}`} />
              <div className={`ml-auto h-1.5 w-6 ${accent}`} />
            </div>
          ))}
        </div>
      ) : type === "screener" ? (
        <div className="flex h-full flex-col gap-1 px-0.5 pt-0.5">
          <div
            className="mb-0.5 h-2.5 w-2.5"
            style={{
              background: muted
                ? "color-mix(in srgb, var(--muted) 40%, transparent)"
                : "color-mix(in srgb, var(--brand-focus) 55%, transparent)",
              clipPath: "polygon(50% 0%, 100% 40%, 80% 40%, 80% 100%, 20% 100%, 20% 40%, 0% 40%)",
            }}
          />
          <div className="grid flex-1 grid-cols-2 gap-0.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={`min-h-[0.55rem] ${ink}`} />
            ))}
          </div>
        </div>
      ) : type === "clock" ? (
        <div className="flex h-full items-center justify-center gap-1.5 px-0.5">
          <div
            className="h-5 w-5 shrink-0 rounded-full border-2"
            style={{
              borderColor: muted
                ? "color-mix(in srgb, var(--muted) 45%, transparent)"
                : "color-mix(in srgb, var(--up) 55%, transparent)",
            }}
          />
          <div className={`h-2 w-10 ${ink}`} />
        </div>
      ) : type === "constituents" ? (
        <div className="flex h-full flex-col gap-1 pt-0.5">
          <div className={`mb-0.5 h-2 w-2 ${accent}`} />
          {[1, 0.85, 0.7].map((o, i) => (
            <div
              key={i}
              className="flex gap-1 opacity-[var(--o)]"
              style={{ ["--o" as string]: o }}
            >
              <div className={`h-1.5 w-7 ${ink}`} />
              <div className={`h-1.5 flex-1 ${ink}`} />
            </div>
          ))}
        </div>
      ) : type === "market-movers" ? (
        <div className="flex h-full flex-col justify-center gap-1 px-0.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-1">
              <div
                className="h-1.5 w-1.5 shrink-0"
                style={{
                  background:
                    i % 2 === 0
                      ? "color-mix(in srgb, var(--up) 55%, transparent)"
                      : "color-mix(in srgb, var(--down) 55%, transparent)",
                  opacity: muted ? 0.4 : 1,
                }}
              />
              <div className={`h-1.5 flex-1 ${ink}`} />
            </div>
          ))}
        </div>
      ) : type === "market-breadth" ? (
        <div className="flex h-full items-end gap-0.5 px-0.5 pb-0.5">
          {[70, 40, 55, 85, 35, 60].map((h, i) => (
            <div
              key={i}
              className="flex-1"
              style={{
                height: `${h}%`,
                background:
                  i % 2 === 0
                    ? "color-mix(in srgb, var(--up) 45%, transparent)"
                    : "color-mix(in srgb, var(--down) 45%, transparent)",
                opacity: muted ? 0.4 : 1,
              }}
            />
          ))}
        </div>
      ) : type === "heatmap" ? (
        <div className="grid h-full grid-cols-3 grid-rows-2 gap-0.5 p-0.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              style={{
                background:
                  i % 3 === 0
                    ? "color-mix(in srgb, var(--down) 40%, transparent)"
                    : "color-mix(in srgb, var(--up) 40%, transparent)",
                opacity: muted ? 0.35 : 1,
              }}
            />
          ))}
        </div>
      ) : type === "market-indices" ? (
        <div className="flex h-full flex-col justify-center gap-1 px-0.5">
          <div className={`h-1.5 w-6 ${accent}`} />
          <svg viewBox="0 0 48 20" className="h-5 w-full" fill="none">
            <path
              d="M2 16 L12 10 L22 13 L34 4 L46 9"
              stroke="var(--brand-focus)"
              strokeWidth="1.5"
              strokeOpacity={muted ? 0.35 : 0.85}
              strokeLinejoin="round"
            />
          </svg>
        </div>
      ) : type === "hot-sectors" ? (
        <div className="flex h-full flex-col justify-center gap-1 px-0.5">
          {[90, 65, 45].map((w, i) => (
            <div
              key={i}
              className="h-1.5"
              style={{
                width: `${w}%`,
                background:
                  i === 0
                    ? "color-mix(in srgb, var(--up) 50%, transparent)"
                    : muted
                      ? "color-mix(in srgb, var(--muted) 35%, transparent)"
                      : "color-mix(in srgb, var(--brand-focus) 40%, transparent)",
              }}
            />
          ))}
        </div>
      ) : type === "news" ? (
        <div className="flex h-full flex-col gap-1.5 pt-0.5">
          <div className={`h-1.5 w-full ${ink}`} />
          <div className={`h-1.5 w-[85%] ${ink}`} />
          <div className={`h-1.5 w-[70%] ${ink}`} />
          <div className={`mt-auto h-1 w-12 ${accent}`} />
        </div>
      ) : type === "account" ? (
        <div className="flex h-full flex-col justify-center gap-1.5 px-0.5">
          {[
            "var(--brand-focus)",
            "color-mix(in srgb, var(--up) 55%, transparent)",
            "color-mix(in srgb, #ca8a04 55%, transparent)",
          ].map((c, i) => (
            <div key={i} className="flex items-center gap-1">
              <div className="h-2 w-2 shrink-0" style={{ background: c }} />
              <div className={`h-1.5 flex-1 ${ink}`} />
            </div>
          ))}
        </div>
      ) : type === "asset-analysis" ? (
        <div className="flex h-full items-center gap-1.5 px-0.5">
          <svg viewBox="0 0 40 28" className="h-full w-[55%]" fill="none">
            <path
              d="M2 22 L10 14 L18 18 L28 6 L38 12"
              stroke="color-mix(in srgb, #ea580c 70%, transparent)"
              strokeWidth="1.6"
              strokeOpacity={muted ? 0.35 : 0.9}
              strokeLinejoin="round"
            />
          </svg>
          <div className="flex h-full flex-1 flex-col justify-center gap-1">
            <div
              className="h-4 w-full"
              style={{
                background: muted
                  ? "color-mix(in srgb, var(--muted) 35%, transparent)"
                  : "color-mix(in srgb, var(--up) 45%, transparent)",
              }}
            />
            <div className={`h-4 w-full ${accent}`} />
          </div>
        </div>
      ) : type === "orders-today" ||
        type === "orders-history" ||
        type === "fills-today" ||
        type === "table-order" ? (
        <div className="flex h-full flex-col justify-center gap-1 px-0.5">
          <div className={`mb-0.5 h-2 w-2 ${accent}`} />
          {[1, 0.85, 0.7].map((o, i) => (
            <div
              key={i}
              className="flex gap-1 opacity-[var(--o)]"
              style={{ ["--o" as string]: o }}
            >
              <div className={`h-1.5 w-6 ${ink}`} />
              <div className={`h-1.5 flex-1 ${ink}`} />
            </div>
          ))}
        </div>
      ) : type === "trade-ticket" ? (
        <div className="flex h-full flex-col gap-1 px-0.5 pt-0.5">
          <div
            className="h-2 w-8 font-semibold"
            style={{
              background: muted
                ? "color-mix(in srgb, var(--muted) 40%, transparent)"
                : "color-mix(in srgb, var(--up) 50%, transparent)",
            }}
          />
          <div className={`h-1.5 w-full ${ink}`} />
          <div className={`h-1.5 w-full ${ink}`} />
          <div className={`mt-auto h-2.5 w-full ${accent}`} />
        </div>
      ) : type === "market-depth" ? (
        <div className="grid h-full grid-cols-2 gap-1">
          <div className="flex flex-col justify-end gap-0.5">
            {[3, 5, 4, 6].map((w, i) => (
              <div
                key={i}
                className="ml-auto h-1.5 bg-[color-mix(in_srgb,var(--down)_40%,transparent)]"
                style={{ width: `${w * 10}%` }}
              />
            ))}
          </div>
          <div className="flex flex-col justify-end gap-0.5">
            {[6, 4, 5, 3].map((w, i) => (
              <div
                key={i}
                className="h-1.5 bg-[color-mix(in_srgb,var(--up)_40%,transparent)]"
                style={{ width: `${w * 10}%` }}
              />
            ))}
          </div>
        </div>
      ) : type === "basket-trade" || type === "grid-trade" ? (
        <div className="grid h-full grid-cols-3 grid-rows-2 gap-0.5 p-0.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={
                i % 2 === 0
                  ? "bg-[color-mix(in_srgb,var(--up)_35%,transparent)]"
                  : "bg-[color-mix(in_srgb,var(--down)_35%,transparent)]"
              }
              style={{ opacity: muted ? 0.35 : 1 }}
            />
          ))}
        </div>
      ) : (
        <div className="flex h-full flex-col gap-1">
          <div className={`h-2 w-12 ${accent}`} />
          <div className={`h-1.5 w-full ${ink}`} />
          <div className={`h-1.5 w-full ${ink}`} />
          <div className={`h-1.5 w-[60%] ${ink}`} />
        </div>
      )}
    </div>
  );
}
