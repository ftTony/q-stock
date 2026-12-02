"use client";

import dynamic from "next/dynamic";
import { useWorkbenchGuideStore } from "@/stores/workbench-guide-store";

const WorkbenchGuideModal = dynamic(
  () =>
    import("@/components/guide/workbench-guide-modal").then((m) => ({
      default: m.WorkbenchGuideModal,
    })),
  { ssr: false },
);

/** Mount once under app shell; sidebar opens via Zustand. */
export function WorkbenchGuideHost() {
  const open = useWorkbenchGuideStore((s) => s.open);
  const closeGuide = useWorkbenchGuideStore((s) => s.closeGuide);
  return <WorkbenchGuideModal open={open} onClose={closeGuide} />;
}
