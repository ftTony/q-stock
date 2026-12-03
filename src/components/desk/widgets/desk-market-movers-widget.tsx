"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { RankBoardPanel } from "@/components/market/rank-board-panel";
import { DeskWidgetStatus } from "@/components/desk/desk-chrome";
import {
  DeskMarketScope,
  resolveDeskMarket,
} from "@/components/desk/widgets/desk-market-scope";
import { useMarketBoards } from "@/hooks/query/use-market";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = { widget: DeskWidget };

/** 市场异动 — gainers + losers from rank boards. */
export function DeskMarketMoversWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const tMarket = useTranslations("market");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const boards = useMarketBoards(market, { refetchInterval: 60_000 });
  const gainers = (boards.data?.boards.gainers ?? []).slice(0, 8);
  const losers = (boards.data?.boards.losers ?? []).slice(0, 8);
  const loading =
    boards.isLoading && gainers.length === 0 && losers.length === 0;

  const onMarket = useCallback(
    (next: Exclude<AssetType, "crypto">) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={market} onChange={onMarket} />
      <div className="qt-scroll min-h-0 flex-1 overflow-auto">
        {loading ? (
          <DeskWidgetStatus>{t("loading")}</DeskWidgetStatus>
        ) : gainers.length === 0 && losers.length === 0 ? (
          <DeskWidgetStatus>{t("marketEmpty")}</DeskWidgetStatus>
        ) : (
          <>
            <RankBoardPanel
              title={tMarket("gainers")}
              items={gainers}
              loading={false}
              watched={new Set()}
              onToggleWatch={() => {}}
              t={tMarket}
              framed={false}
              variant="desk"
            />
            <RankBoardPanel
              title={tMarket("losers")}
              items={losers}
              loading={false}
              watched={new Set()}
              onToggleWatch={() => {}}
              t={tMarket}
              framed={false}
              variant="desk"
            />
          </>
        )}
      </div>
    </div>
  );
}
