"use client";

import dynamic from "next/dynamic";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SymbolRailDepth } from "@/components/symbol/rail/symbol-rail-depth";
import { RailPanelSkeleton } from "@/components/ui/panel-skeleton";
import type { AssetType } from "@/lib/types";

function MarketPanelFallback({ rows = 5 }: { rows?: number }) {
  return <RailPanelSkeleton rows={rows} className="min-h-[10rem] p-0" />;
}

const SymbolFundsPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-funds-panel").then((m) => ({
      default: m.SymbolFundsPanel,
    })),
  { ssr: false, loading: () => <MarketPanelFallback rows={4} /> },
);

const SymbolShortPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-short-panel").then((m) => ({
      default: m.SymbolShortPanel,
    })),
  { ssr: false, loading: () => <MarketPanelFallback rows={3} /> },
);

const SymbolChipsPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-chips-panel").then((m) => ({
      default: m.SymbolChipsPanel,
    })),
  { ssr: false, loading: () => <MarketPanelFallback rows={4} /> },
);

type Props = {
  symbol: string;
  assetType: AssetType;
  /**
   * H5 only: keep the below-fold depth book/tape out of the first paint.
   * The depth hook opens 2 WS channels + 2 REST fetches + a 4s poll on mount;
   * deferring it until near-viewport keeps the mobile critical path lean.
   * Desktop callers omit this and keep the original eager behavior.
   */
  deferDepth?: boolean;
  /** Prefer funds before depth (stocks / H5); crypto keeps depth first. */
  fundsFirst?: boolean;
};

type MarketSection = "depth" | "funds" | "short" | "chips";

/** Product order: funds → depth(+trades) → chips → short. */
export function marketSectionOrder(fundsFirst: boolean): MarketSection[] {
  return fundsFirst
    ? ["funds", "depth", "chips", "short"]
    : ["depth", "funds", "chips", "short"];
}

/** Mount heavy panels after idle — shells stay reserved so the rail does not jump. */
function useDeferredMount(delayMs = 400) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const run = () => setReady(true);
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(run, { timeout: delayMs + 1600 });
    } else {
      timeoutId = setTimeout(run, delayMs);
    }
    return () => {
      if (idleId != null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, [delayMs]);
  return ready;
}

function SectionShell({
  children,
  className = "border-t border-[var(--aw-hairline)] px-3 py-3",
  minClassName = "min-h-[10rem]",
}: {
  children: ReactNode;
  className?: string;
  minClassName?: string;
}) {
  return <div className={`${className} ${minClassName}`}>{children}</div>;
}

function LazySection({
  children,
  ready,
  rootMargin = "120px",
  className = "border-t border-[var(--aw-hairline)] px-3 py-3",
  minClassName = "min-h-[10rem]",
  fallbackRows = 4,
}: {
  children: ReactNode;
  /** When false, keep the reserved skeleton (do not mount the panel yet). */
  ready?: boolean;
  rootMargin?: string;
  className?: string;
  minClassName?: string;
  fallbackRows?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const canMount = ready !== false;

  useEffect(() => {
    if (!canMount) return;
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, rootMargin, canMount]);

  return (
    <div ref={ref} className={`${className} ${minClassName}`}>
      {canMount && visible ? (
        children
      ) : (
        <MarketPanelFallback rows={fallbackRows} />
      )}
    </div>
  );
}

export function SymbolRailMarket({
  symbol,
  assetType,
  deferDepth = false,
  fundsFirst = false,
}: Props) {
  const showFunds =
    assetType === "stock" || assetType === "hk" || assetType === "cn";
  const showShort = assetType === "stock" || assetType === "hk";
  const showChips =
    assetType === "stock" || assetType === "hk" || assetType === "cn";
  const deferred = useDeferredMount(500);
  // Equity: funds first (session summary). Crypto: depth first (no funds).
  const preferFundsFirst = fundsFirst || showFunds;

  const depth = (
    <SymbolRailDepth mode="split" symbol={symbol} assetType={assetType} />
  );
  /**
   * When funds lead the rail, defer depth with the same idle gate so
   * closed-session copy does not flash between sibling skeletons.
   */
  const depthDeferred = deferDepth || preferFundsFirst;
  const sections: Record<MarketSection, ReactNode> = {
    depth: depthDeferred ? (
      <LazySection
        ready={deferred}
        rootMargin="120px"
        className="border-t border-[var(--aw-hairline)]"
        minClassName="min-h-[8rem]"
        fallbackRows={6}
      >
        {depth}
      </LazySection>
    ) : (
      <SectionShell
        className="border-t border-[var(--aw-hairline)]"
        minClassName="min-h-[8rem]"
      >
        {depth}
      </SectionShell>
    ),
    funds: showFunds ? (
      preferFundsFirst ? (
        // No border-b — next section's border-t is the only hairline (avoid 2px stack).
        <SectionShell className="px-3 py-3" minClassName="min-h-[12rem]">
          <SymbolFundsPanel symbol={symbol} assetType={assetType} />
        </SectionShell>
      ) : (
        <LazySection
          ready={deferred}
          minClassName="min-h-[12rem]"
          fallbackRows={4}
        >
          <SymbolFundsPanel symbol={symbol} assetType={assetType} />
        </LazySection>
      )
    ) : null,
    short: showShort ? (
      <LazySection ready={deferred} minClassName="min-h-[10rem]" fallbackRows={3}>
        <SymbolShortPanel symbol={symbol} assetType={assetType} />
      </LazySection>
    ) : null,
    chips: showChips ? (
      <LazySection
        ready={deferred}
        rootMargin="200px"
        minClassName="min-h-[12rem]"
        fallbackRows={4}
      >
        <SymbolChipsPanel symbol={symbol} assetType={assetType} />
      </LazySection>
    ) : null,
  };

  return (
    <div className="bg-[var(--aw-canvas)]">
      {marketSectionOrder(preferFundsFirst).map((section) => (
        <Fragment key={section}>{sections[section]}</Fragment>
      ))}
    </div>
  );
}
