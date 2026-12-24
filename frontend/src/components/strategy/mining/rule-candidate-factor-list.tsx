"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { MiningFactor } from "@/hooks/query/use-strategy-mining";

const GROUP_ORDER = [
  "momentum",
  "ma",
  "candle",
  "volatility",
  "volume",
  "position",
] as const;

const GROUP_I18N: Record<(typeof GROUP_ORDER)[number], string> = {
  momentum: "miningGroup_momentum",
  ma: "miningGroup_ma",
  candle: "miningGroup_candle",
  volatility: "miningGroup_volatility",
  volume: "miningGroup_volume",
  position: "miningGroup_position",
};

type Props = {
  factors: MiningFactor[];
  selected: string[];
  maxFactors: number;
  onToggle: (id: string) => void;
  onReplaceSelection: (ids: string[]) => void;
  factorLabel: (f: MiningFactor) => string;
  /** Drawer: fill height; default was compact rail scroll. */
  variant?: "rail" | "drawer";
};

type StrategiesT = ReturnType<typeof useTranslations>;

function groupTitle(group: string, t: StrategiesT) {
  const key = GROUP_I18N[group as keyof typeof GROUP_I18N];
  return key ? t(key) : group;
}

export function RuleCandidateFactorList({
  factors,
  selected,
  maxFactors,
  onToggle,
  onReplaceSelection,
  factorLabel,
  variant = "rail",
}: Props) {
  const t = useTranslations("strategies");
  const drawer = variant === "drawer";
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const [onlySelected, setOnlySelected] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string> | null>(null);

  const byGroup = useMemo(() => {
    const map = new Map<string, MiningFactor[]>();
    for (const f of factors) {
      const g = f.group || "momentum";
      const list = map.get(g) ?? [];
      list.push(f);
      map.set(g, list);
    }
    return map;
  }, [factors]);

  const orderedGroups = useMemo(
    () => [
      ...GROUP_ORDER.filter((g) => byGroup.has(g)),
      ...[...byGroup.keys()].filter(
        (g) => !(GROUP_ORDER as readonly string[]).includes(g),
      ),
    ],
    [byGroup],
  );

  useEffect(() => {
    if (openGroups !== null || !orderedGroups.length) return;
    const withSel = new Set(
      orderedGroups.filter((g) =>
        (byGroup.get(g) ?? []).some((f) => selectedSet.has(f.id)),
      ),
    );
    setOpenGroups(withSel.size ? withSel : new Set(orderedGroups.slice(0, 1)));
  }, [openGroups, orderedGroups, byGroup, selectedSet]);

  const open = openGroups ?? new Set<string>();

  function toggleGroup(group: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  }

  function setGroupSelection(group: string, selectAll: boolean) {
    const groupIds = new Set((byGroup.get(group) ?? []).map((f) => f.id));
    if (!selectAll) {
      onReplaceSelection(selected.filter((id) => !groupIds.has(id)));
      return;
    }
    const kept = selected.filter((id) => !groupIds.has(id));
    const room = Math.max(0, maxFactors - kept.length);
    const add = [...groupIds].slice(0, room);
    onReplaceSelection([...kept, ...add]);
  }

  return (
    <div
      className={
        drawer
          ? "flex min-h-0 flex-1 flex-col"
          : "border-b border-[var(--border)]"
      }
    >
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-2">
        <span className="text-[11px] font-medium text-[var(--muted)]">
          {drawer ? t("miningFactorsPickHint") : t("miningFactors")}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlySelected((v) => !v)}
            className={`qt-btn qt-btn-ghost h-6 px-1.5 text-[10px] ${
              onlySelected ? "text-[var(--brand)]" : "text-[var(--muted)]"
            }`}
          >
            {t("miningFactorsOnlySelected")}
          </button>
          <span className="text-[10px] tabular-nums text-[var(--muted)]">
            {selected.length}/{maxFactors}
          </span>
        </div>
      </div>

      <div
        className={
          drawer ? "min-h-0 flex-1 overflow-y-auto" : "max-h-64 overflow-y-auto"
        }
      >
        {orderedGroups.map((group) => {
          const items = byGroup.get(group) ?? [];
          const selectedInGroup = items.filter((f) => selectedSet.has(f.id));
          const visible = onlySelected ? selectedInGroup : items;
          if (onlySelected && !visible.length) return null;

          const expanded = onlySelected || open.has(group);
          const allOn =
            items.length > 0 && items.every((f) => selectedSet.has(f.id));

          return (
            <div key={group} className="border-t border-[var(--border)]">
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => toggleGroup(group)}
                  aria-expanded={expanded}
                  className="flex min-w-0 flex-1 items-center gap-1.5 px-3 py-2 text-left hover:bg-[var(--surface-2)]"
                >
                  <span
                    className={`inline-block text-[10px] text-[var(--muted)] transition-transform ${
                      expanded ? "rotate-90" : ""
                    }`}
                    aria-hidden
                  >
                    ▸
                  </span>
                  <span className="min-w-0 truncate text-[11px] font-medium text-[var(--muted)]">
                    {groupTitle(group, t)}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] tabular-nums text-[var(--muted)]">
                    {selectedInGroup.length}/{items.length}
                  </span>
                </button>
                {!onlySelected ? (
                  <button
                    type="button"
                    className="shrink-0 px-2 text-[10px] text-[var(--muted)] hover:text-[var(--foreground)]"
                    onClick={() => setGroupSelection(group, !allOn)}
                  >
                    {allOn ? t("miningGroupClear") : t("miningGroupSelectAll")}
                  </button>
                ) : null}
              </div>

              {expanded ? (
                <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                  {visible.map((f) => {
                    const checked = selectedSet.has(f.id);
                    const atCap = !checked && selected.length >= maxFactors;
                    return (
                      <li key={f.id}>
                        <label
                          className={`flex items-center gap-2 py-1.5 pl-7 pr-3 text-[12px] ${
                            atCap
                              ? "cursor-not-allowed opacity-50"
                              : "cursor-pointer hover:bg-[var(--surface-2)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={atCap}
                            onChange={() => onToggle(f.id)}
                            className="size-3.5 shrink-0 accent-[var(--brand)]"
                          />
                          <span className="min-w-0 truncate">
                            {factorLabel(f)}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
