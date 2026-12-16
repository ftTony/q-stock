"use client";

import {
  useLayoutEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

type Align = "right" | "left";

type Props = {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  /** Used for outside-click so parent can treat menu as part of the control. */
  menuRef?: RefObject<HTMLDivElement | null>;
  align?: Align;
  /** Menu width in px — keeps right-edge aligned with the trigger. */
  width?: number;
  className?: string;
  children: ReactNode;
};

type MenuPos = { top: number; left: number; maxHeight: number };

/**
 * Fixed portal menu for header chrome.
 * Avoids clipping by workbench `overflow-hidden` parents (language / alerts / avatar).
 * Flips above the anchor when there is not enough room below.
 */
export function TopbarPortalMenu({
  open,
  anchorRef,
  menuRef,
  align = "right",
  width = 208,
  className = "",
  children,
}: Props) {
  const [pos, setPos] = useState<MenuPos | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setPos(null);
      return;
    }
    const place = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const left =
        align === "right"
          ? Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8))
          : Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const gap = 6;
      const spaceBelow = window.innerHeight - r.bottom - gap - 8;
      const spaceAbove = r.top - gap - 8;
      const measured = menuRef?.current?.offsetHeight ?? 0;
      const need = measured > 0 ? measured : 280;
      const preferBelow = spaceBelow >= need || spaceBelow >= spaceAbove;
      if (preferBelow) {
        setPos({
          top: r.bottom + gap,
          left,
          maxHeight: Math.max(120, spaceBelow),
        });
      } else {
        const maxHeight = Math.max(120, spaceAbove);
        const h = measured > 0 ? Math.min(measured, maxHeight) : maxHeight;
        setPos({
          top: Math.max(8, r.top - gap - h),
          left,
          maxHeight,
        });
      }
    };
    place();
    const raf = window.requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchorRef, menuRef, align, width, children]);

  if (!open || !pos || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={menuRef}
      className={`fixed z-[90] overflow-y-auto qt-scroll ${className}`}
      style={{
        top: pos.top,
        left: pos.left,
        width,
        maxHeight: pos.maxHeight,
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
