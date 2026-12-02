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
import type { AssetType } from "@/lib/types";

const SymbolFundsPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-funds-panel").then((m) => ({
      default: m.SymbolFundsPanel,
    })),
  { ssr: false },
);

const SymbolShortPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-short-panel").then((m) => ({
      default: m.SymbolShortPanel,
    })),
  { ssr: false },
);

const SymbolChipsPanel = dynamic(
  () =>
    import("@/components/symbol/panels/symbol-chips-panel").then((m) => ({
      default: m.SymbolChipsPanel,
    })),
  { ssr: false },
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
  /** H5 only: put capital distribution before time & sales. */
  fundsFirst?: boolean;
};

type MarketSection = "depth" | "funds" | "short" | "chips";

export function marketSectionOrder(fundsFirst: boolean): MarketSection[] {
  return fundsFirst
    ? ["funds", "depth", "short", "chips"]
    : ["depth", "funds", "short", "chips"];
}

/** Mount below-fold Market panels after idle / first paint to avoid candle fan-out. */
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

function LazySection({
  children,
  rootMargin = "120px",
  className = "border-t border-[var(--aw-hairline)] px-3 py-3",
  placeholderClassName = "h-16",
}: {
  children: ReactNode;
  rootMargin?: string;
  className?: string;
  placeholderClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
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
  }, [visible, rootMargin]);

  return (
    <div ref={ref} className={className}>
      {visible ? children : <div className={placeholderClassName} aria-hidden />}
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

  const depth = (
    <SymbolRailDepth mode="split" symbol={symbol} assetType={assetType} />
  );
  const sections: Record<MarketSection, ReactNode> = {
    depth: deferDepth ? (
      <LazySection
        rootMargin="120px"
        className=""
        placeholderClassName="min-h-[9rem]"
      >
        {depth}
      </LazySection>
    ) : (
      depth
    ),
    funds:
      deferred && showFunds ? (
        <LazySection>
          <SymbolFundsPanel symbol={symbol} assetType={assetType} />
        </LazySection>
      ) : null,
    short:
      deferred && showShort ? (
        <LazySection>
          <SymbolShortPanel symbol={symbol} assetType={assetType} />
        </LazySection>
      ) : null,
    chips:
      deferred && showChips ? (
        <LazySection rootMargin="200px">
          <SymbolChipsPanel symbol={symbol} assetType={assetType} />
        </LazySection>
      ) : null,
  };

  return (
    <div className="bg-[var(--aw-canvas)]">
      {marketSectionOrder(fundsFirst).map((section) => (
        <Fragment key={section}>{sections[section]}</Fragment>
      ))}
    </div>
  );
}
