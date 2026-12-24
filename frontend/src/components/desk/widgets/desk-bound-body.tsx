"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DeskTextAction } from "@/components/desk/desk-chrome";

type Props = {
  openPicker: () => void;
  /** Left of the strip (e.g. resolution chips). Omit → floating 更换, no empty bar. */
  toolbar?: ReactNode;
  children: ReactNode;
};

/** Bound widget body: optional tool strip + replace, never a replace-only bar. */
export function DeskBoundBody({ openPicker, toolbar, children }: Props) {
  const t = useTranslations("desk");

  if (toolbar) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex h-7 shrink-0 items-center gap-0.5 border-b border-[var(--border)] px-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
            {toolbar}
          </div>
          <DeskTextAction onClick={openPicker}>{t("replace")}</DeskTextAction>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0">
      <div className="absolute right-1 top-0.5 z-10">
        <DeskTextAction onClick={openPicker}>{t("replace")}</DeskTextAction>
      </div>
      <div className="h-full min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
