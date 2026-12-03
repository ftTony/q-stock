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

/** 行情列表 — hot board, capped by /api/ranks. */
export function DeskQuoteListWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const tMarket = useTranslations("market");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const boards = useMarketBoards(market, { refetchInterval: 60_000 });
  const items = (boards.data?.boards.hot ?? []).slice(0, 20);
  const loading = boards.isLoading && items.length === 0;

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
        <RankBoardPanel
          title=""
          items={items}
          loading={loading}
          watched={new Set()}
          onToggleWatch={() => {}}
          t={tMarket}
          framed={false}
          variant="desk"
        />
        {!loading && items.length === 0 ? (
          <DeskWidgetStatus>{t("marketEmpty")}</DeskWidgetStatus>
        ) : null}
      </div>
    </div>
  );
}
