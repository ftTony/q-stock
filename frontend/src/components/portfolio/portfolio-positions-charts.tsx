"use client";

import { PortfolioAllocationDonut } from "@/components/portfolio/portfolio-allocation-donut";
import { PortfolioPnlBars } from "@/components/portfolio/portfolio-pnl-bars";
import type { PaperPosition } from "@/components/portfolio/types";

type Props = {
  positions: PaperPosition[];
  labels: {
    chartPnl: string;
    chartAllocation: string;
  };
};

export function PortfolioPositionsCharts({ positions, labels }: Props) {
  if (positions.length === 0) return null;

  return (
    <div className="grid gap-0 border-t border-[var(--border)] lg:grid-cols-2 lg:divide-x lg:divide-[var(--border)]">
      <div className="flex min-h-[200px] min-w-0 flex-col pt-4 lg:pr-4">
        <h3 className="mb-2 shrink-0 text-sm font-semibold tracking-tight">
          {labels.chartPnl}
        </h3>
        <div className="flex min-h-0 flex-1 items-center">
          <PortfolioPnlBars positions={positions} ariaLabel={labels.chartPnl} />
        </div>
      </div>
      <div className="flex min-h-[200px] min-w-0 flex-col border-t border-[var(--border)] pt-4 lg:border-t-0 lg:pl-4">
        <h3 className="mb-2 shrink-0 text-sm font-semibold tracking-tight">
          {labels.chartAllocation}
        </h3>
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <PortfolioAllocationDonut
            positions={positions}
            ariaLabel={labels.chartAllocation}
          />
        </div>
      </div>
    </div>
  );
}
