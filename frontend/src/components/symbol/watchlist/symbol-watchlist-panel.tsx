"use client";

import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import {
  IconWatchlistCollapse,
  IconSettingsGear,
} from "@/components/symbol/watchlist/watchlist-toggle-icons";
import { SymbolAlertModal } from "@/components/symbol/alerts/symbol-alert-modal";
import {
  customGroupId,
  isCustomGroupKey,
  SymbolWatchlistGroupTabs,
} from "@/components/symbol/watchlist/symbol-watchlist-group-tabs";
import type { GroupKey } from "@/components/symbol/watchlist/symbol-watchlist-manage-sidebar";
import { SymbolWatchlistSettingsModal } from "@/components/symbol/watchlist/symbol-watchlist-settings-modal";
import { SymbolWatchlistSortCols } from "@/components/symbol/watchlist/symbol-watchlist-sort-cols";
import { SymbolWatchlistVirtualList } from "@/components/symbol/watchlist/symbol-watchlist-virtual-list";
import {
  SymbolWatchlistContextMenu,
  type WatchlistContextMenuState,
} from "@/components/symbol/watchlist/symbol-watchlist-context-menu";
import {
  sortWatchlistRows,
  type WatchlistSortState,
} from "@/components/symbol/watchlist/sort-watchlist-rows";
import { useWatchlistWithLiveQuotes } from "@/components/symbol/watchlist/use-watchlist-live-quotes";
import { EmptyStateBlock } from "@/components/symbol/shared/symbol-empty-art";
import { SymbolWatchlistPaneSkeleton } from "@/components/symbol/watchlist/symbol-watchlist-pane-skeleton";
import {
  useWatchlistGroupDetail,
  useWatchlistGroups,
} from "@/hooks/query/use-watchlist-groups";
import { useMounted } from "@/hooks/use-mounted";
import { queryKeys } from "@/lib/query/keys";
import type { AssetType } from "@/lib/types";

type Props = {
  currentSymbol: string;
  currentAssetType: AssetType;
  onCollapse?: () => void;
  /** False on H5 (pane is CSS-hidden) so we skip quote polling on small hosts. */
  quotesEnabled?: boolean;
  /** Desk / nested chrome already shows title — hide the dock h2. */
  embedded?: boolean;
};

type AlertTarget = {
  symbol: string;
  assetType: AssetType;
  defaultPrice?: string;
} | null;

/** Futu-style left watchlist column (名称代码 / 最新价 / 涨跌幅). */
export function SymbolWatchlistPanel({
  currentSymbol,
  currentAssetType,
  onCollapse,
  quotesEnabled = true,
  embedded = false,
}: Props) {
  const t = useTranslations("symbol");
  const tMarket = useTranslations("market");
  const tCommon = useTranslations("common");
  const tWatch = useTranslations("watchlist");
  const mounted = useMounted();
  const { status } = useSession();
  const qc = useQueryClient();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<WatchlistContextMenuState>(null);
  const [alertTarget, setAlertTarget] = useState<AlertTarget>(null);
  const [sort, setSort] = useState<WatchlistSortState>(null);
  const [group, setGroup] = useState<GroupKey>("all");
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closeAlert = useCallback(() => setAlertTarget(null), []);
  const onRowContextMenu = useCallback(
    (
      e: React.MouseEvent,
      row: { symbol: string; assetType: AssetType },
    ) => {
      setCtxMenu({
        x: e.clientX,
        y: e.clientY,
        symbol: row.symbol,
        assetType: row.assetType,
      });
    },
    [],
  );

  const authenticated = mounted && status === "authenticated";
  const live = authenticated && quotesEnabled;
  const watchlist = useWatchlistWithLiveQuotes(live);
  const groupsQuery = useWatchlistGroups(authenticated);
  const customGroupKey = isCustomGroupKey(group) ? group : null;
  const groupDetailQuery = useWatchlistGroupDetail(
    customGroupKey ? customGroupId(customGroupKey) : null,
    authenticated && Boolean(customGroupKey),
  );

  const rows = useMemo(
    () => watchlist.data?.items ?? [],
    [watchlist.data?.items],
  );
  const customGroups = useMemo(
    () =>
      (groupsQuery.data?.groups ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        count: g.count ?? 0,
      })),
    [groupsQuery.data?.groups],
  );

  const filteredRows = useMemo(() => {
    if (group === "all") return rows;
    if (!isCustomGroupKey(group)) {
      return rows.filter((r) => r.assetType === group);
    }
    if (groupDetailQuery.isLoading) return [];
    const memberIds = new Set(
      (groupDetailQuery.data?.items ?? []).map((i) => i.id),
    );
    return rows.filter((r) => memberIds.has(r.id));
  }, [rows, group, groupDetailQuery.data?.items, groupDetailQuery.isLoading]);

  const sortedRows = useMemo(
    () => sortWatchlistRows(filteredRows, sort),
    [filteredRows, sort],
  );
  const loading = watchlist.isLoading;
  const error =
    watchlist.error instanceof Error
      ? watchlist.error.message
      : watchlist.error
        ? tCommon("error")
        : null;

  const onChanged = useCallback(() => {
    void qc.invalidateQueries({ queryKey: queryKeys.watchlist.all });
  }, [qc]);

  return (
    <aside className="aw-watchlist-pane flex min-h-0 flex-col overflow-hidden bg-[var(--aw-canvas)]">
      <div className="aw-watchlist-head shrink-0">
        {/* Left: title + groups. Right: actions pinned to pane edge via CSS. */}
        <div className="aw-watchlist-head-main">
          {embedded ? null : (
            <h2 className="aw-watchlist-title shrink-0">{t("watchlistDock")}</h2>
          )}
          {authenticated ? (
            <SymbolWatchlistGroupTabs
              group={group}
              onSelect={setGroup}
              customGroups={customGroups}
              labels={{
                groupAll: t("watchlistGroupAll"),
                stocks: tMarket("stocks"),
                hk: tMarket("hk"),
                cn: tMarket("cn"),
                crypto: tMarket("crypto"),
                more: t("watchlistGroupsMore"),
              }}
            />
          ) : null}
        </div>
        <div className="aw-watchlist-head-actions">
          <button
            type="button"
            className="aw-watchlist-collapse-btn"
            title={t("watchlistSettings")}
            aria-label={t("watchlistSettings")}
            onClick={() => setSettingsOpen(true)}
          >
            <IconSettingsGear className="h-4 w-4" />
          </button>
          {onCollapse ? (
            <button
              type="button"
              className="aw-watchlist-collapse-btn"
              aria-label={t("watchlistCollapse")}
              title={t("watchlistCollapse")}
              onClick={onCollapse}
            >
              <IconWatchlistCollapse className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>

      <SymbolWatchlistSettingsModal
        open={settingsOpen}
        onClose={closeSettings}
        onChanged={onChanged}
      />
      {alertTarget ? (
        <SymbolAlertModal
          open
          onClose={closeAlert}
          symbol={alertTarget.symbol}
          assetType={alertTarget.assetType}
          defaultPrice={alertTarget.defaultPrice}
        />
      ) : null}
      <SymbolWatchlistContextMenu
        open={ctxMenu}
        onClose={() => setCtxMenu(null)}
        currentSymbol={currentSymbol}
        currentAssetType={currentAssetType}
        onManage={() => setSettingsOpen(true)}
        onAlert={(row) => {
          const match = rows.find(
            (r) =>
              r.symbol.toUpperCase() === row.symbol.toUpperCase() &&
              r.assetType === row.assetType,
          );
          const px = match?.quote?.price;
          setAlertTarget({
            symbol: row.symbol,
            assetType: row.assetType,
            defaultPrice:
              typeof px === "number" && px > 0
                ? String(Number(px.toFixed(4)))
                : undefined,
          });
        }}
      />

      <SymbolWatchlistSortCols
        sort={sort}
        onSortChange={setSort}
        cols={[
          { key: "name", label: t("watchlistColName"), align: "left" },
          { key: "price", label: t("watchlistColPrice"), align: "right" },
          { key: "chg", label: t("watchlistColChg"), align: "right" },
          { key: "chgAmt", label: t("watchlistColChgAmt"), align: "right" },
        ]}
      />

      {sortedRows.length > 0 ? (
        // Prefer cached rows over auth/skeleton — ClientFetchError can briefly
        // flip session to null during soft-nav and used to flash the login gate.
        <SymbolWatchlistVirtualList
          rows={sortedRows}
          currentSymbol={currentSymbol}
          currentAssetType={currentAssetType}
          onRowContextMenu={onRowContextMenu}
        />
      ) : status === "unauthenticated" ? (
        <div className="flex flex-1 flex-col items-center justify-center px-3 py-6">
          <AuthLoginGate
            compact
            title={tWatch("loginTitle")}
            body={tWatch("loginBody")}
            hint={tWatch("loginHint")}
          />
        </div>
      ) : !mounted ||
        status === "loading" ||
        loading ||
        !quotesEnabled ||
        (isCustomGroupKey(group) && groupDetailQuery.isLoading) ? (
        // First paint / session / desktop gate with empty cache only.
        <SymbolWatchlistPaneSkeleton label={tCommon("loading")} />
      ) : error ? (
        <p className="aw-caption flex flex-1 items-center justify-center px-3 py-8 text-center text-[var(--down)]">
          {error}
        </p>
      ) : rows.length > 0 && filteredRows.length === 0 ? (
        <EmptyStateBlock art="watchlist" label={t("watchlistGroupEmpty")} />
      ) : (
        <EmptyStateBlock art="watchlist" label={tMarket("watchlistEmpty")}>
          <Link
            href="/markets"
            className="aw-text-link text-[12px]"
          >
            {tMarket("viewAll")}
          </Link>
        </EmptyStateBlock>
      )}
    </aside>
  );
}
