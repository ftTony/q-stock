"use client";

import { useCallback, useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useLoginModalOptional } from "@/components/auth/login-modal-context";
import {
  analysisAlertTargetFromRow,
  type AnalysisAlertTarget,
} from "@/components/analysis/analysis-rank-alert";
import type { AnalysisTableRow } from "@/components/analysis/types";
import { SymbolAlertModal } from "@/components/symbol/alerts/symbol-alert-modal";

/** Alert modal open state for the analysis rank board. */
export function useAnalysisRankAlert() {
  const [alertTarget, setAlertTarget] = useState<AnalysisAlertTarget>(null);
  const { data: session } = useSession();
  const loginModal = useLoginModalOptional();
  const closeAlert = useCallback(() => setAlertTarget(null), []);

  const onAlert = useCallback(
    (row: AnalysisTableRow) => {
      if (!session?.user) {
        loginModal?.openLogin();
        return;
      }
      setAlertTarget(analysisAlertTargetFromRow(row));
    },
    [loginModal, session?.user],
  );

  return { alertTarget, closeAlert, onAlert };
}

/** Per-symbol alert modal host. */
export function AnalysisRankTableOverlays({
  alertTarget,
  onCloseAlert,
}: {
  alertTarget: AnalysisAlertTarget;
  onCloseAlert: () => void;
}) {
  if (!alertTarget) return null;
  return (
    <SymbolAlertModal
      open
      onClose={onCloseAlert}
      symbol={alertTarget.symbol}
      assetType={alertTarget.assetType}
      defaultPrice={alertTarget.defaultPrice}
    />
  );
}
