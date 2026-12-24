"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useMounted } from "@/hooks/use-mounted";
import { useSymbolSearch } from "@/hooks/query/use-symbol-search";
import { MiningFieldLabel } from "@/components/strategy/mining/rule-candidate-ui";
import type { AssetType } from "@/lib/types";

type Props = {
  symbols: string[];
  assetType: AssetType;
  max: number;
  onChange: (symbols: string[]) => void;
  onCap: () => void;
};

export function RuleCandidateUniverse({
  symbols,
  assetType,
  max,
  onChange,
  onCap,
}: Props) {
  const t = useTranslations("strategies");
  const reactListId = useId();
  const mounted = useMounted();
  const listId = mounted ? reactListId : undefined;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [open, setOpen] = useState(false);

  const search = useSymbolSearch(debouncedQ, assetType, debouncedQ.length > 0);
  const results = search.data?.results ?? [];
  const searching = search.isFetching;

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(handle);
  }, [q]);

  useEffect(() => {
    setQ("");
    setDebouncedQ("");
    setOpen(false);
  }, [assetType]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  function addSymbol(symbol: string) {
    const next = symbol.trim().toUpperCase();
    if (!next || symbols.includes(next)) {
      setQ("");
      setOpen(false);
      return;
    }
    if (symbols.length >= max) {
      onCap();
      return;
    }
    onChange([...symbols, next]);
    setQ("");
    setOpen(false);
  }

  function removeSymbol(symbol: string) {
    onChange(symbols.filter((s) => s !== symbol));
  }

  return (
    <div ref={wrapRef} className="relative space-y-1.5">
      <MiningFieldLabel>{t("miningUniverse")}</MiningFieldLabel>
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (results.length || searching) setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            const first = results[0];
            if (first) addSymbol(first.symbol);
          }
        }}
        placeholder={t("miningUniverseSearch", { max })}
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open && (results.length > 0 || searching) ? true : undefined}
        className="qt-input box-border h-8 w-full px-2.5 text-[12px] leading-none"
      />
      {open && (results.length > 0 || searching) ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-0.5 max-h-48 overflow-auto border border-[var(--border)] bg-[var(--panel)] shadow-[0_8px_24px_rgba(15,23,42,0.08)] qt-scroll"
        >
          {searching && results.length === 0 ? (
            <li className="px-2.5 py-2 text-[11px] text-[var(--muted)]">…</li>
          ) : null}
          {results.map((r) => {
            const taken = symbols.includes(r.symbol.toUpperCase());
            return (
              <li key={`${r.assetType}-${r.symbol}`} role="option">
                <button
                  type="button"
                  disabled={taken}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-[12px] hover:bg-[var(--sidebar-hover)] disabled:opacity-40"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => addSymbol(r.symbol)}
                >
                  <span className="min-w-0 truncate">
                    <span className="font-semibold tabular-nums">
                      {r.symbol}
                    </span>
                    {r.description &&
                    r.description.toUpperCase() !== r.symbol.toUpperCase() ? (
                      <span className="ml-1.5 text-[var(--muted)]">
                        {r.description}
                      </span>
                    ) : null}
                  </span>
                  {taken ? (
                    <span className="shrink-0 text-[10px] text-[var(--muted)]">
                      ✓
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {symbols.length ? (
        <div className="flex flex-wrap gap-1">
          {symbols.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => removeSymbol(sym)}
              className="inline-flex items-center gap-1 border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] tabular-nums leading-none text-[var(--foreground)] hover:border-[var(--muted)]"
              title={t("miningUniverseRemove")}
            >
              {sym}
              <span className="text-[var(--muted)]" aria-hidden>
                ×
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-[var(--muted)]">
          {t("miningUniverseHint", { max })}
        </p>
      )}
    </div>
  );
}
