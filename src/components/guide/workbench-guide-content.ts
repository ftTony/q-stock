import { WORKBENCH_GUIDE_EN } from "@/components/guide/workbench-guide-content-en";
import { WORKBENCH_GUIDE_ZH } from "@/components/guide/workbench-guide-content-zh";
import type { WorkbenchGuideCopy } from "@/components/guide/workbench-guide-types";

/** zh-CN / zh-TW → 中文手册；其余语言用英文（i18n 包亦可再覆盖）。 */
export function getWorkbenchGuideCopy(locale: string): WorkbenchGuideCopy {
  if (locale === "zh-CN" || locale === "zh-TW" || locale.startsWith("zh")) {
    return WORKBENCH_GUIDE_ZH;
  }
  return WORKBENCH_GUIDE_EN;
}
