"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import {
  SPOTLIGHT_SCRIM,
  spotlightHoleShadow,
  spotlightTipBodyClassName,
  spotlightTipClassName,
  spotlightTipDismissClassName,
  spotlightTipMutedClassName,
  spotlightTipTitleClassName,
} from "@/components/onboarding/spotlight-chrome";
import { SYMBOL_RAIL_GUIDE_STORAGE_KEY } from "@/components/symbol/rail/symbol-rail-guide-storage";

export { SYMBOL_RAIL_GUIDE_STORAGE_KEY };

type Props = {
  onGoPlan: () => void;
  /** Opens paper-trade ticket (quote bar / dock). Omit when canOrder is false. */
  onGoOrder?: () => void;
  /** Close trade dock when leaving the order step so review/plan stays visible. */
  onLeaveOrder?: () => void;
  onGoReview: () => void;
  /** When false (e.g. index), order step is removed from the tour. */
  canOrder?: boolean;
};

type Step = {
  selector: string;
  titleKey: "guidePlanTitle" | "guideOrderTitle" | "guideReviewTitle";
  bodyKey: "guidePlanBody" | "guideOrderBody" | "guideReviewBody";
  prepare: "plan" | "order" | "review";
};

const ALL_STEPS: Step[] = [
  {
    selector: '[data-tour="rail-plan"]',
    titleKey: "guidePlanTitle",
    bodyKey: "guidePlanBody",
    prepare: "plan",
  },
  {
    // Quote-bar primary only — avoid off-screen plan CTA with the same tour id.
    selector: '[data-tour="rail-order"][data-guide-primary]',
    titleKey: "guideOrderTitle",
    bodyKey: "guideOrderBody",
    prepare: "order",
  },
  {
    selector: '[data-tour="rail-review"]',
    titleKey: "guideReviewTitle",
    bodyKey: "guideReviewBody",
    prepare: "review",
  },
];

const STEPS_NO_ORDER: Step[] = ALL_STEPS.filter((s) => s.prepare !== "order");

type Hole = { top: number; left: number; width: number; height: number };

function firstVisible(selector: string): Element | null {
  const nodes = document.querySelectorAll(selector);
  let fallback: Element | null = null;
  const vh = typeof window !== "undefined" ? window.innerHeight : 0;
  const vw = typeof window !== "undefined" ? window.innerWidth : 0;
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (!fallback) fallback = el;
    const inView = r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
    if (inView) return el;
  }
  return fallback;
}

function measure(selector: string): Hole | null {
  const el = firstVisible(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const pad = 6;
  return {
    top: Math.max(0, r.top - pad),
    left: Math.max(0, r.left - pad),
    width: r.width + pad * 2,
    height: r.height + pad * 2,
  };
}

function wantsForceGuide() {
  try {
    const q = new URLSearchParams(window.location.search);
    const v = q.get("guide") ?? q.get("onboarding");
    return v === "1" || v === "true";
  } catch {
    return false;
  }
}

/** Mask tour on symbol rail: 计划 → 下单入口 → 复盘. */
export function SymbolRailGuide({
  onGoPlan,
  onGoOrder,
  onLeaveOrder,
  onGoReview,
  canOrder = true,
}: Props) {
  const t = useTranslations("symbolRail");
  const orderEnabled = Boolean(canOrder && onGoOrder);
  const steps = useMemo(
    () => (orderEnabled ? ALL_STEPS : STEPS_NO_ORDER),
    [orderEnabled],
  );
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [hole, setHole] = useState<Hole | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    try {
      if (wantsForceGuide()) {
        window.localStorage.removeItem(SYMBOL_RAIL_GUIDE_STORAGE_KEY);
        setActive(true);
        return;
      }
      setActive(
        window.localStorage.getItem(SYMBOL_RAIL_GUIDE_STORAGE_KEY) !== "1",
      );
    } catch {
      setActive(true);
    }
  }, []);

  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(0, steps.length - 1)));
  }, [steps.length]);

  const prepare = useCallback(
    (key: Step["prepare"]) => {
      if (key === "plan") {
        onLeaveOrder?.();
        onGoPlan();
        return;
      }
      if (key === "order") {
        onGoOrder?.();
        return;
      }
      onLeaveOrder?.();
      onGoReview();
    },
    [onGoPlan, onGoOrder, onLeaveOrder, onGoReview],
  );

  const refresh = useCallback(() => {
    const step = steps[Math.min(index, steps.length - 1)];
    if (!step) {
      setHole(null);
      return;
    }
    setHole(measure(step.selector));
  }, [index, steps]);

  useEffect(() => {
    if (!active || !mounted || steps.length === 0) return;
    prepare(steps[Math.min(index, steps.length - 1)]!.prepare);
    const timers = [40, 160, 400].map((ms) => window.setTimeout(refresh, ms));
    refresh();
    const onResize = () => refresh();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [active, mounted, index, prepare, refresh, steps]);

  function finish() {
    try {
      window.localStorage.setItem(SYMBOL_RAIL_GUIDE_STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    onLeaveOrder?.();
    setActive(false);
  }

  function go(delta: number) {
    setIndex((i) => {
      const next = i + delta;
      if (next < 0) return 0;
      if (next >= steps.length) {
        finish();
        return i;
      }
      return next;
    });
  }

  if (!mounted || !active || steps.length === 0) return null;

  const step = steps[Math.min(index, steps.length - 1)]!;
  const tipW = Math.min(
    280,
    typeof window !== "undefined" ? window.innerWidth - 24 : 280,
  );
  let tipTop = 80;
  let tipLeft = 12;
  if (hole && typeof window !== "undefined") {
    const below = hole.top + hole.height + 12;
    const above = hole.top - 148;
    tipTop = below + 140 < window.innerHeight ? below : Math.max(12, above);
    tipLeft = Math.min(
      window.innerWidth - tipW - 12,
      Math.max(12, hole.left + hole.width / 2 - tipW / 2),
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label={t("guideDismiss")}
        className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
        onClick={finish}
      />
      {hole ? (
        <div
          aria-hidden
          className="pointer-events-none absolute transition-all duration-200"
          style={{
            top: hole.top,
            left: hole.left,
            width: hole.width,
            height: hole.height,
            boxShadow: spotlightHoleShadow(),
          }}
        />
      ) : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: SPOTLIGHT_SCRIM }}
        />
      )}

      <div
        className={spotlightTipClassName}
        style={{ top: tipTop, left: tipLeft, width: tipW }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={`text-[11px] tabular-nums ${spotlightTipMutedClassName}`}>
          {index + 1} / {steps.length}
        </p>
        <h2 className={spotlightTipTitleClassName}>{t(step.titleKey)}</h2>
        <p className={spotlightTipBodyClassName}>{t(step.bodyKey)}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            className={spotlightTipDismissClassName}
            onClick={finish}
          >
            {t("guideDismiss")}
          </button>
          <div className="flex gap-1.5">
            {index > 0 ? (
              <button
                type="button"
                className="qt-btn qt-btn-ghost h-8 px-2.5 text-[12px]"
                onClick={() => go(-1)}
              >
                {t("guidePrev")}
              </button>
            ) : null}
            <button
              type="button"
              className="qt-btn qt-btn-primary h-8 px-2.5 text-[12px]"
              onClick={() => go(1)}
            >
              {index >= steps.length - 1 ? t("guideDone") : t("guideNext")}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
