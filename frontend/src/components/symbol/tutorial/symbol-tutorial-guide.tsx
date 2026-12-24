"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import {
  SPOTLIGHT_SCRIM_SOFT,
  spotlightAwTipBodyClassName,
  spotlightAwTipClassName,
  spotlightAwTipDismissClassName,
  spotlightAwTipMutedClassName,
  spotlightAwTipTitleClassName,
  spotlightHoleShadow,
  spotlightOutlineShadow,
} from "@/components/onboarding/spotlight-chrome";
import {
  getTutorialGuide,
  type TutorialAction,
  type TutorialGuideStep,
} from "@/components/symbol/tutorial/symbol-tutorial-model";

type Hole = { top: number; left: number; width: number; height: number };

function firstVisible(selector: string): Element | null {
  let fallback: Element | null = null;
  const vh = typeof window !== "undefined" ? window.innerHeight : 0;
  const vw = typeof window !== "undefined" ? window.innerWidth : 0;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (!fallback) fallback = el;
    if (r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw) return el;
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

/**
 * Beginner spotlight shown right after 「动手试试」: closes the tutorial
 * drawer, performs the action, then highlights the real control with copy.
 * Anchors that are not on screen are dropped (e.g. drawing on a narrow H5).
 */
export function SymbolTutorialGuide({
  action,
  onClose,
}: {
  action: TutorialAction | null;
  onClose: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("pathGuide");
  const defined = getTutorialGuide(locale, action);
  const [mounted, setMounted] = useState(false);
  // Delay a beat so the triggered tab switch / panel mount paints first.
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [steps, setSteps] = useState<TutorialGuideStep[]>([]);
  const [hole, setHole] = useState<Hole | null>(null);
  /** True once anchors have been measured at least once. */
  const [resolved, setResolved] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    setIndex(0);
    setReady(false);
    setResolved(false);
    // SideDrawer keeps its body alive for 320ms while sliding out. A modal
    // opened by 「动手试试」 can mount a frame later — give it extra time so
    // we do not close the guide before its anchor exists.
    const delay = defined[0]?.mode === "overlay" ? 600 : 360;
    const id = window.setTimeout(() => setReady(true), delay);
    return () => window.clearTimeout(id);
  }, [action, defined]);

  const refresh = useCallback(() => {
    const visible = defined.filter((s) => firstVisible(s.selector));
    setSteps(visible);
    setResolved(true);
    if (!visible.length) {
      setHole(null);
      return;
    }
    const safe = Math.min(index, visible.length - 1);
    if (safe !== index) setIndex(safe);
    setHole(measure(visible[safe]!.selector));
  }, [defined, index]);

  useEffect(() => {
    if (!mounted || !ready || defined.length === 0) return;
    refresh();
    const onResize = () => refresh();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    const timers = [40, 200, 500, 900].map((ms) =>
      window.setTimeout(refresh, ms),
    );
    // An overlay guide is tied to a modal the user may close directly. Poll
    // the anchor so the guide returns to the lesson instead of leaving a
    // floating blue ring over an empty page.
    const poll =
      defined[0]?.mode === "overlay"
        ? window.setInterval(() => {
            const selector =
              defined[Math.min(index, defined.length - 1)]?.selector ?? "";
            if (selector && !firstVisible(selector)) {
              setSteps([]);
              setResolved(true);
              setHole(null);
            }
          }, 400)
        : null;
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      timers.forEach((id) => window.clearTimeout(id));
      if (poll) window.clearInterval(poll);
    };
  }, [mounted, ready, defined, refresh, index]);

  useEffect(() => {
    if (!mounted || !ready || defined.length === 0 || (resolved && steps.length === 0))
      return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mounted, ready, defined.length, resolved, steps.length, onClose]);

  // Nothing to highlight (action without a guide, or every anchor off-screen
  // on narrow H5): close right away so the tutorial drawer is restored
  // instead of leaving the user stranded on the chart.
  useEffect(() => {
    if (!mounted || !ready) return;
    if (defined.length === 0 || (resolved && steps.length === 0)) onClose();
  }, [mounted, ready, defined.length, resolved, steps.length, onClose]);

  // All anchors off-screen (e.g. narrow H5): nothing useful to highlight.
  if (!mounted || !ready || defined.length === 0 || (resolved && steps.length === 0))
    return null;

  const step = steps[Math.min(index, Math.max(0, steps.length - 1))];
  const placement = step?.placement ?? "auto";
  /** 「动手试试」 already opened a top-level modal: outline, do not dim. */
  const overlay = step?.mode === "overlay";
  const baseTipW = Math.min(280, window.innerWidth - 24);
  // A centered modal leaves only a narrow gutter. Shrink the card so it fits
  // there instead of being pushed back over the modal's content.
  const leftSpace = hole ? hole.left - 12 : 0;
  const leftFits = placement === "left" && leftSpace >= 170;
  const tipW = leftFits
    ? Math.min(240, Math.max(150, leftSpace - 16))
    : baseTipW;
  let tipTop = 80;
  let tipLeft = 12;
  if (hole) {
    const below = hole.top + hole.height + 12;
    const above = hole.top - 148;
    const autoTop =
      below + 140 < window.innerHeight ? below : Math.max(12, above);
    const autoLeft = Math.min(
      window.innerWidth - tipW - 12,
      Math.max(12, hole.left + hole.width / 2 - tipW / 2),
    );
    if (leftFits) {
      // Keep the tip in the dimmed gutter left of the drawer / modal.
      tipTop = Math.min(
        Math.max(12, window.innerHeight - 170),
        Math.max(12, hole.top + 8),
      );
      tipLeft = Math.max(12, hole.left - tipW - 16);
    } else if (overlay) {
      // Narrow screens have no gutter: park the card at the bottom rather
      // than covering the modal's title and list.
      tipTop = Math.max(12, window.innerHeight - 170);
      tipLeft = Math.round((window.innerWidth - tipW) / 2);
    } else {
      tipTop = autoTop;
      tipLeft = autoLeft;
    }
  } else {
    tipTop = Math.max(12, Math.round((window.innerHeight - 150) / 2));
    tipLeft = Math.round((window.innerWidth - tipW) / 2);
  }
  const total = Math.max(steps.length, 1);

  return createPortal(
    <div
      className={`fixed inset-0 ${
        overlay ? "z-[110] pointer-events-none" : "z-[95]"
      }`}
      role="dialog"
      aria-modal={overlay ? undefined : "true"}
    >
      {/* Overlay mode must not intercept clicks on the already-open modal. */}
      {!overlay ? (
        <button
          type="button"
          aria-label={t("dismiss")}
          className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
          onClick={onClose}
        />
      ) : null}
      {hole ? (
        <div
          aria-hidden
          className="pointer-events-none absolute transition-all duration-200"
          style={{
            top: hole.top,
            left: hole.left,
            width: hole.width,
            height: hole.height,
            boxShadow: overlay
              ? spotlightOutlineShadow()
              : spotlightHoleShadow(SPOTLIGHT_SCRIM_SOFT),
          }}
        />
      ) : overlay ? null : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: SPOTLIGHT_SCRIM_SOFT }}
        />
      )}

      <div
        className={`${spotlightAwTipClassName} ${
          overlay ? "pointer-events-auto" : ""
        }`}
        style={{ top: tipTop, left: tipLeft, width: tipW }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={`text-[11px] tabular-nums ${spotlightAwTipMutedClassName}`}>
          {Math.min(index + 1, total)} / {total}
        </p>
        <h2 className={spotlightAwTipTitleClassName}>{step?.title ?? ""}</h2>
        <p className={spotlightAwTipBodyClassName}>{step?.body ?? ""}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            className={spotlightAwTipDismissClassName}
            onClick={onClose}
          >
            {t("dismiss")}
          </button>
          <div className="flex gap-1.5">
            {index > 0 ? (
              <button
                type="button"
                className="qt-btn qt-btn-ghost h-8 px-2.5 text-[12px]"
                onClick={() => setIndex((i) => i - 1)}
              >
                {t("prev")}
              </button>
            ) : null}
            <button
              type="button"
              className="qt-btn qt-btn-primary h-8 px-2.5 text-[12px]"
              onClick={() => {
                if (index >= steps.length - 1) onClose();
                else setIndex((i) => i + 1);
              }}
            >
              {index >= steps.length - 1 ? t("done") : t("next")}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
