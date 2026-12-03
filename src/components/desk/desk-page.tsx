"use client";

import dynamic from "next/dynamic";
import { DeskNarrowFallback } from "@/components/desk/desk-narrow-fallback";
import { LG_MIN, useMinWidth } from "@/hooks/use-min-width";

const DeskPageDesktop = dynamic(
  () =>
    import("@/components/desk/desk-page-desktop").then((m) => m.DeskPageDesktop),
  { ssr: false },
);

/**
 * H5: tip only (no desk engine / RGL / workbench CSS).
 * Desktop: lazy-load the workspace.
 */
export function DeskPage() {
  const isDesktop = useMinWidth(LG_MIN);
  if (!isDesktop) return <DeskNarrowFallback />;
  return <DeskPageDesktop />;
}
