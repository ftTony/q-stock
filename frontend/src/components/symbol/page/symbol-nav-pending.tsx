"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AssetType } from "@/lib/types";
import { InlineLoading } from "@/components/ui/panel-skeleton";

export type SymbolNavTarget = {
  symbol: string;
  assetType: AssetType;
};

type Ctx = {
  pending: SymbolNavTarget | null;
  setPending: (next: SymbolNavTarget | null) => void;
  /** True when navigating away from the currently loaded symbol. */
  isSwitching: boolean;
};

const SymbolNavPendingContext = createContext<Ctx | null>(null);

function sameTarget(
  a: SymbolNavTarget | null | undefined,
  symbol: string,
  assetType: AssetType,
): boolean {
  if (!a) return false;
  return (
    a.assetType === assetType &&
    a.symbol.toUpperCase() === symbol.toUpperCase()
  );
}

export function SymbolNavPendingProvider({
  loadedSymbol,
  loadedAssetType,
  children,
}: {
  loadedSymbol: string;
  loadedAssetType: AssetType;
  children: ReactNode;
}) {
  const [pending, setPendingState] = useState<SymbolNavTarget | null>(null);

  const setPending = useCallback((next: SymbolNavTarget | null) => {
    setPendingState(next);
  }, []);

  // Soft-nav finished: RSC committed new props.
  useEffect(() => {
    setPendingState((prev) =>
      sameTarget(prev, loadedSymbol, loadedAssetType) ? null : prev,
    );
  }, [loadedSymbol, loadedAssetType]);

  const isSwitching = Boolean(
    pending && !sameTarget(pending, loadedSymbol, loadedAssetType),
  );

  const value = useMemo(
    () => ({ pending, setPending, isSwitching }),
    [pending, setPending, isSwitching],
  );

  return (
    <SymbolNavPendingContext.Provider value={value}>
      {children}
    </SymbolNavPendingContext.Provider>
  );
}

/**
 * Cover quote + chart + rail only (parent must wrap that region, not the
 * workbench topbar). Dim/block clicks while soft-nav resolves; center chip
 * so the mask is not a blank freeze.
 */
export function SymbolNavPendingOverlay({ label }: { label?: string }) {
  const { isSwitching } = useSymbolNavPending();
  if (!isSwitching) return null;
  return (
    <div
      className="pointer-events-auto absolute inset-0 z-[40] flex items-center justify-center bg-[color-mix(in_srgb,var(--aw-canvas,var(--panel))_72%,transparent)] backdrop-blur-[1px]"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
    >
      <div className="rounded-md border border-[var(--aw-hairline,var(--border))] bg-[var(--panel,var(--surface))]/92 px-3 py-2 shadow-sm backdrop-blur-[2px]">
        <InlineLoading label={label} className="text-[13px]" />
      </div>
    </div>
  );
}

export function useSymbolNavPending(): Ctx {
  const ctx = useContext(SymbolNavPendingContext);
  if (!ctx) {
    return {
      pending: null,
      setPending: () => {},
      isSwitching: false,
    };
  }
  return ctx;
}

/** Highlight row for loaded symbol or optimistic pending target. */
export function isSymbolNavActive(
  rowSymbol: string,
  rowAssetType: AssetType,
  currentSymbol: string,
  currentAssetType: AssetType,
  pending: SymbolNavTarget | null,
): boolean {
  if (sameTarget(pending, rowSymbol, rowAssetType)) return true;
  if (pending) return false;
  return (
    rowAssetType === currentAssetType &&
    rowSymbol.toUpperCase() === currentSymbol.toUpperCase()
  );
}
