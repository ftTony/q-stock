import type { WorkbenchGuideCopy } from "@/components/guide/workbench-guide-types";

function isZhGuideLocale(locale: string): boolean {
  return locale === "zh-CN" || locale === "zh-TW" || locale.startsWith("zh");
}

/**
 * Locale-split handbook copy — dynamic import so EN/ZH are separate chunks
 * (avoid shipping both ~25KB text packs when the modal opens).
 */
export async function loadWorkbenchGuideCopy(
  locale: string,
): Promise<WorkbenchGuideCopy> {
  if (isZhGuideLocale(locale)) {
    const m = await import("@/components/guide/workbench-guide-content-zh");
    return m.WORKBENCH_GUIDE_ZH;
  }
  const m = await import("@/components/guide/workbench-guide-content-en");
  return m.WORKBENCH_GUIDE_EN;
}
