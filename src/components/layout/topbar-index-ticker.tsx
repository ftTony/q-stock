"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { formatNumber } from "@/lib/format-number";
import type { IndexQuote } from "@/components/market/markets-types";
import { useMarketIndices } from "@/hooks/query/use-market";
import {
  mergeIndexQuotes,
  seedIndexQuotes,
} from "@/lib/market/index-quotes";
import {
  quotePollIntervalMs,
  useQuoteChannels,
} from "@/hooks/use-quote-socket";
import { queryKeys } from "@/lib/query/keys";
import { LG_MIN, useMinWidth } from "@/hooks/use-min-width";
import { useMounted } from "@/hooks/use-mounted";
import type { ServerMessage } from "@/lib/market/stream/protocol";
import type { AssetType } from "@/lib/types";

const MARKETS: Array<Exclude<AssetType, "crypto">> = ["stock", "hk", "cn"];

const ROTATE_MS = 5_000;

/** Tiny caret — color comes from parent (`currentColor` / --up/--down). */
function IndexMoveIcon({ up }: { up: boolean }) {
  return (
    <svg
      className="h-2 w-2 shrink-0"
      viewBox="0 0 10 10"
      fill="currentColor"
      aria-hidden
    >
      {up ? (
        <path d="M5 1.5L9 8H1L5 1.5Z" />
      ) : (
        <path d="M5 8.5L1 2h8L5 8.5Z" />
      )}
    </svg>
  );
}

function IndexChip({ item }: { item: IndexQuote }) {
  const t = useTranslations("market");
  const mounted = useMounted();
  const pct = item.percentChange;
  const flat = pct == null || !Number.isFinite(pct) || pct === 0;
  const up = pct != null && pct > 0;

  let fullName = item.symbol;
  if (item.nameKey) {
    try {
      fullName = t(item.nameKey as "indexSpx");
    } catch {
      fullName = item.symbol;
    }
  }

  let shortName = item.symbol;
  if (item.shortNameKey && t.has(item.shortNameKey as "indexSpxShort")) {
    shortName = t(item.shortNameKey as "indexSpxShort");
  } else {
    const cjk = fullName.match(/[\u4e00-\u9fff]/);
    shortName = cjk?.[0] ?? item.symbol;
  }

  const moveClass = flat
    ? "text-[var(--muted)]"
    : up
      ? "text-[var(--up)]"
      : "text-[var(--down)]";

  return (
    <Link
      href={`/symbol/${item.assetType}/${item.symbol}`}
      className="flex h-7 shrink-0 items-center gap-[6px] px-0 transition hover:bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)]"
      title={fullName}
    >
      <span className="text-[12px] leading-none tracking-[-0.08px] text-[var(--muted)] sm:hidden">
        {shortName}
      </span>
      <span className="hidden max-w-[7rem] truncate text-[12px] leading-none tracking-[-0.08px] text-[var(--muted)] sm:inline">
        {fullName}
      </span>
      {/* Seed rows are null on SSR; client may already have live prices — wait for mount. */}
      {mounted && item.price != null ? (
        <>
          <span className="hidden text-[12px] font-semibold leading-none tabular-nums tracking-[-0.12px] text-[var(--foreground)] sm:inline">
            {formatNumber(item.price, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 text-[12px] font-medium leading-none tabular-nums ${moveClass}`}
          >
            {pct == null ? (
              "—"
            ) : (
              <>
                {!flat ? <IndexMoveIcon up={up} /> : null}
                {`${up ? "+" : ""}${pct.toFixed(1)}%`}
              </>
            )}
          </span>
        </>
      ) : (
        <span className="h-3 w-8 animate-pulse rounded-sm bg-[var(--surface-2)] sm:w-14" />
      )}
    </Link>
  );
}

/** Header ticker: auto-rotate US / HK / CN index triples (WS push + HTTP fallback). */
export function TopbarIndexTicker() {
  const qc = useQueryClient();
  const isDesktop = useMinWidth(LG_MIN);
  const [page, setPage] = useState(0);
  const [pollFast, setPollFast] = useState(true);

  const onWsMessage = useCallback(
    (msg: ServerMessage) => {
      if (msg.op === "indices") {
        const key = queryKeys.market.indices(msg.assetType);
        qc.setQueryData(key, (prev: { indices?: IndexQuote[] } | undefined) => {
          const seed = seedIndexQuotes(msg.assetType);
          const base = prev?.indices?.length ? prev.indices : seed;
          return { indices: mergeIndexQuotes(base, msg.indices) };
        });
        return;
      }
      if (msg.op === "snapshot" && msg.indicesByMarket) {
        for (const market of MARKETS) {
          const indices = msg.indicesByMarket[market];
          if (!indices) continue;
          const key = queryKeys.market.indices(market);
          qc.setQueryData(
            key,
            (prev: { indices?: IndexQuote[] } | undefined) => {
              const seed = seedIndexQuotes(market);
              const base = prev?.indices?.length ? prev.indices : seed;
              return { indices: mergeIndexQuotes(base, indices) };
            },
          );
        }
      }
    },
    [qc],
  );

  const {
    enabled: wsEnabled,
    connected: wsConnected,
    degraded: wsDegraded,
    push: wsPush,
  } = useQuoteChannels([{ type: "indices" }], onWsMessage);

  const interval = useMemo(() => {
    if (pollFast || !wsPush || wsDegraded) {
      // Warm-up: never 3 markets × 3s — desktop 8s, H5 12s (small-server).
      return isDesktop ? 8_000 : 12_000;
    }
    const base = quotePollIntervalMs({
      enabled: wsEnabled,
      connected: wsConnected,
      degraded: wsDegraded,
      push: wsPush,
    });
    if (typeof base === "number") {
      // Desktop floor 15s once warm; H5 20s.
      return Math.max(base, isDesktop ? 15_000 : 20_000);
    }
    return base;
  }, [pollFast, wsPush, wsDegraded, wsEnabled, wsConnected, isDesktop]);

  // One market HTTP poll at a time (visible page); neighbors via WS indices push.
  const stockQ = useMarketIndices("stock", {
    enabled: page === 0,
    refetchInterval: page === 0 ? interval : false,
  });
  const hkQ = useMarketIndices("hk", {
    enabled: page === 1,
    refetchInterval: page === 1 ? interval : false,
  });
  const cnQ = useMarketIndices("cn", {
    enabled: page === 2,
    refetchInterval: page === 2 ? interval : false,
  });

  const bundles = useMemo(() => {
    const byMarket: Record<string, IndexQuote[]> = {
      stock: (stockQ.data?.indices as IndexQuote[] | undefined) ?? [],
      hk: (hkQ.data?.indices as IndexQuote[] | undefined) ?? [],
      cn: (cnQ.data?.indices as IndexQuote[] | undefined) ?? [],
    };
    return MARKETS.map((assetType) => {
      const live = byMarket[assetType] ?? [];
      const indices = live.length
        ? mergeIndexQuotes(seedIndexQuotes(assetType), live)
        : seedIndexQuotes(assetType);
      return { assetType, indices };
    });
  }, [stockQ.data, hkQ.data, cnQ.data]);

  useEffect(() => {
    const hasAnyPrice = bundles.some((b) =>
      b.indices.some(
        (i) => i.price != null && Number.isFinite(i.price) && i.price > 0,
      ),
    );
    setPollFast(!hasAnyPrice || !wsPush || wsDegraded);
  }, [bundles, wsPush, wsDegraded]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPage((p) => (p + 1) % MARKETS.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, []);

  const current = bundles[page] ?? bundles[0];
  const slots = (current?.indices.length
    ? current.indices
    : seedIndexQuotes(current?.assetType ?? "stock")
  ).slice(0, 3);

  return (
    <div
      key={page}
      className="flex shrink-0 items-center gap-6 animate-[qtFade_0.35s_ease] sm:min-w-0 sm:gap-8 sm:overflow-hidden"
    >
      {slots.map((item) => (
        <div key={item.id} className="shrink-0">
          <IndexChip item={item} />
        </div>
      ))}
    </div>
  );
}
