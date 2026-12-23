"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import {
  useAdoptMiningFactor,
  useCreateMiningJob,
  useMiningCatalog,
  useMiningJob,
  type MiningFactor,
} from "@/hooks/query/use-strategy-mining";
import { LAB_SIDEBAR_PRIMARY_BTN } from "@/components/strategy/strategies-lab-guest-rail";
import { RuleCandidateFactorEntry } from "@/components/strategy/mining/rule-candidate-factor-entry";
import { RuleCandidateFactorList } from "@/components/strategy/mining/rule-candidate-factor-list";
import { RuleCandidateResults } from "@/components/strategy/mining/rule-candidate-results";
import {
  MiningFieldLabel,
  MiningSectionTitle,
  MINING_NUM,
} from "@/components/strategy/mining/rule-candidate-ui";
import { RuleCandidateUniverse } from "@/components/strategy/mining/rule-candidate-universe";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QtDatePicker } from "@/components/ui/qt-date-picker";
import { QtSelect } from "@/components/ui/qt-select";
import { SideDrawer } from "@/components/ui/side-drawer";
import { TopToast, type ToastTone } from "@/components/ui/top-toast";
import type { AssetType } from "@/lib/types";

const DEFAULT_FROM = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 2);
  return d.toISOString().slice(0, 10);
};
const DEFAULT_TO = () => new Date().toISOString().slice(0, 10);

export function RuleCandidateConsole() {
  const t = useTranslations("strategies");
  const router = useRouter();
  const catalogQ = useMiningCatalog(true);
  const createMut = useCreateMiningJob();
  const adoptMut = useAdoptMiningFactor();

  const [symbols, setSymbols] = useState<string[]>(["AAPL", "MSFT", "GOOGL"]);
  const [assetType, setAssetType] = useState<AssetType>("stock");
  const [rangeFrom, setRangeFrom] = useState(DEFAULT_FROM);
  const [rangeTo, setRangeTo] = useState(DEFAULT_TO);
  const [selectedFactors, setSelectedFactors] = useState<string[] | null>(null);
  const [slipBps, setSlipBps] = useState(5);
  const [corrThreshold, setCorrThreshold] = useState(0.7);
  const [finalistLimit, setFinalistLimit] = useState(5);
  const [jobId, setJobId] = useState<string | null>(null);
  const [adoptFactorId, setAdoptFactorId] = useState<string | null>(null);
  const [factorsOpen, setFactorsOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>("neutral");
  const [toastKey, setToastKey] = useState(0);

  const jobQ = useMiningJob(jobId);
  const job = jobQ.data?.job;
  const maxSymbols = catalogQ.data?.maxSymbols ?? 50;
  const maxFactors = catalogQ.data?.maxFactors ?? 20;
  const factors = useMemo(
    () => catalogQ.data?.factors ?? [],
    [catalogQ.data?.factors],
  );

  useEffect(() => {
    if (selectedFactors !== null || !factors.length) return;
    const defaults = factors
      .filter((f) => f.defaultSelected)
      .map((f) => f.id);
    setSelectedFactors(
      defaults.length ? defaults : factors.slice(0, 6).map((f) => f.id),
    );
  }, [factors, selectedFactors]);

  const activeSelection = useMemo(
    () => selectedFactors ?? [],
    [selectedFactors],
  );
  const factorIds = activeSelection;

  function factorLabel(f: MiningFactor) {
    const key = `miningFactor_${f.id}`;
    return t.has(key) ? t(key) : f.name;
  }

  function toast(message: string, tone: ToastTone = "neutral") {
    setToastTone(tone);
    setToastMsg(message);
    setToastKey((k) => k + 1);
  }

  async function onDiscover() {
    if (symbols.length > maxSymbols) {
      toast(t("miningUniverseTooLarge", { max: maxSymbols }), "error");
      return;
    }
    if (!symbols.length) {
      toast(t("miningEmptyUniverse"), "error");
      return;
    }
    if (!factorIds.length) {
      toast(t("miningEmptyFactors"), "error");
      return;
    }
    if (factorIds.length > maxFactors) {
      toast(t("miningFactorsTooMany", { max: maxFactors }), "error");
      return;
    }
    try {
      const res = await createMut.mutateAsync({
        symbols,
        assetType,
        rangeFrom,
        rangeTo,
        factorIds,
        slipBps,
        corrThreshold,
        finalistLimit,
      });
      setJobId(res.job.id);
      toast(t("miningQueued"));
    } catch (err) {
      toast(err instanceof Error ? err.message : t("miningFailed"), "error");
    }
  }

  async function confirmAdopt() {
    if (!jobId || !adoptFactorId) return;
    try {
      const res = await adoptMut.mutateAsync({
        jobId,
        factorId: adoptFactorId,
      });
      setAdoptFactorId(null);
      toast(t("miningAdopted"));
      if (res.strategy?.id) {
        const qs = new URLSearchParams({
          fromMining: "1",
          symbol: (symbols[0] ?? "AAPL").toUpperCase(),
          assetType,
          rangeFrom,
          rangeTo,
        });
        router.push(`/strategies/${res.strategy.id}?${qs.toString()}`);
      }
    } catch (err) {
      toast(
        err instanceof Error ? err.message : t("miningAdoptFailed"),
        "error",
      );
    }
  }

  function toggleFactor(id: string) {
    const cur = activeSelection;
    if (cur.includes(id)) {
      setSelectedFactors(cur.filter((x) => x !== id));
      return;
    }
    if (cur.length >= maxFactors) {
      toast(t("miningFactorsTooMany", { max: maxFactors }), "error");
      return;
    }
    setSelectedFactors([...cur, id]);
  }

  const busy =
    createMut.isPending ||
    job?.status === "pending" ||
    job?.status === "running";

  const paramFields = [
    {
      label: t("miningSlip"),
      node: (
        <input
          type="number"
          min={0}
          max={50}
          inputMode="numeric"
          value={slipBps}
          onChange={(e) => setSlipBps(Number(e.target.value) || 0)}
          className={MINING_NUM}
        />
      ),
    },
    {
      label: t("miningCorr"),
      node: (
        <input
          type="number"
          min={0.1}
          max={0.99}
          step={0.05}
          inputMode="decimal"
          value={corrThreshold}
          onChange={(e) => setCorrThreshold(Number(e.target.value) || 0.7)}
          className={MINING_NUM}
        />
      ),
    },
    {
      label: t("miningFinalists"),
      node: (
        <input
          type="number"
          min={1}
          max={10}
          inputMode="numeric"
          value={finalistLimit}
          onChange={(e) => setFinalistLimit(Number(e.target.value) || 5)}
          className={MINING_NUM}
        />
      ),
    },
  ] as const;

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row lg:overflow-hidden">
      <aside className="flex max-h-[46%] w-full shrink-0 flex-col border-b border-[var(--border)] bg-[var(--panel)] lg:max-h-none lg:w-[280px] lg:border-b-0 lg:border-r">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-3 py-2.5">
          <span className="text-[12px] font-medium">{t("miningConfig")}</span>
          <span className="text-[10px] tabular-nums text-[var(--muted)]">
            ≤{maxSymbols}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <MiningSectionTitle>{t("miningSectionUniverse")}</MiningSectionTitle>
          <div className="space-y-2.5 px-3 py-2.5">
            <RuleCandidateUniverse
              symbols={symbols}
              assetType={assetType}
              max={maxSymbols}
              onChange={setSymbols}
              onCap={() =>
                toast(t("miningUniverseTooLarge", { max: maxSymbols }), "error")
              }
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <MiningFieldLabel>{t("market")}</MiningFieldLabel>
                <QtSelect
                  value={assetType}
                  onChange={(v) => setAssetType(v as AssetType)}
                  aria-label={t("market")}
                  triggerClassName="h-8 px-2 text-[12px]"
                  options={[
                    { value: "stock", label: t("miningMarketUs") },
                    { value: "hk", label: t("miningMarketHk") },
                    { value: "cn", label: t("miningMarketCn") },
                    { value: "crypto", label: t("miningMarketCrypto") },
                  ]}
                />
              </div>
              <div className="min-w-0">
                <MiningFieldLabel>{t("miningFreq")}</MiningFieldLabel>
                <QtSelect
                  value="1d"
                  onChange={() => {}}
                  disabled
                  aria-label={t("miningFreq")}
                  triggerClassName="h-8 px-2 text-[12px]"
                  options={[{ value: "1d", label: t("miningFreqDaily") }]}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <MiningFieldLabel>{t("from")}</MiningFieldLabel>
                <QtDatePicker
                  value={rangeFrom}
                  max={rangeTo || undefined}
                  onChange={setRangeFrom}
                  ariaLabel={t("from")}
                  triggerClassName="h-8 px-1.5 text-[12px]"
                />
              </div>
              <div className="min-w-0">
                <MiningFieldLabel>{t("to")}</MiningFieldLabel>
                <QtDatePicker
                  value={rangeTo}
                  min={rangeFrom || undefined}
                  onChange={setRangeTo}
                  ariaLabel={t("to")}
                  triggerClassName="h-8 px-1.5 text-[12px]"
                />
              </div>
            </div>
          </div>

          <MiningSectionTitle>{t("miningSectionCost")}</MiningSectionTitle>
          <div className="space-y-2.5 px-3 py-2.5">
            {paramFields.map((row) => (
              <label key={row.label} className="block min-w-0">
                <MiningFieldLabel>{row.label}</MiningFieldLabel>
                {row.node}
              </label>
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--border)] px-3 py-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onDiscover()}
            className={`${LAB_SIDEBAR_PRIMARY_BTN} disabled:opacity-50`}
          >
            {busy ? t("miningRunning") : t("miningDiscover")}
          </button>
        </div>
      </aside>

      <RuleCandidateResults
        job={job}
        onAdopt={(id) => setAdoptFactorId(id)}
        factorStrip={
          <RuleCandidateFactorEntry
            labels={activeSelection.map((id) => {
              const f = factors.find((x) => x.id === id);
              return f ? factorLabel(f) : id;
            })}
            count={activeSelection.length}
            max={maxFactors}
            onOpen={() => setFactorsOpen(true)}
          />
        }
      />

      <SideDrawer
        open={factorsOpen}
        onClose={() => setFactorsOpen(false)}
        title={t("miningFactors")}
        titleAside={`${activeSelection.length}/${maxFactors}`}
        widthClassName="w-full max-w-[min(100vw,22rem)] sm:max-w-[22rem]"
        headerTrailing={
          <button
            type="button"
            className="qt-btn qt-btn-primary h-7 px-2.5 text-[12px]"
            onClick={() => setFactorsOpen(false)}
          >
            {t("miningFactorsDone")}
          </button>
        }
      >
        <RuleCandidateFactorList
          variant="drawer"
          factors={factors}
          selected={activeSelection}
          maxFactors={maxFactors}
          onToggle={toggleFactor}
          onReplaceSelection={(ids) => {
            if (ids.length > maxFactors) {
              toast(t("miningFactorsTooMany", { max: maxFactors }), "error");
              setSelectedFactors(ids.slice(0, maxFactors));
              return;
            }
            setSelectedFactors(ids);
          }}
          factorLabel={factorLabel}
        />
      </SideDrawer>

      <ConfirmDialog
        open={Boolean(adoptFactorId)}
        title={t("miningAdoptTitle")}
        description={t("miningAdoptBody")}
        cancelLabel={t("blockModalCancel")}
        confirmLabel={t("miningAdoptConfirm")}
        onConfirm={() => void confirmAdopt()}
        onCancel={() => setAdoptFactorId(null)}
      />
      {toastMsg ? (
        <TopToast
          key={toastKey}
          message={toastMsg}
          tone={toastTone}
          onDismiss={() => setToastMsg(null)}
        />
      ) : null}
    </div>
  );
}
