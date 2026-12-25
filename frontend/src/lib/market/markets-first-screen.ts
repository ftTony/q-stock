import { unstable_cache } from "next/cache";
import { fetchServerRankBoards } from "@/lib/api/market-server";
import {
  emptyBoards,
  type RankBoards,
} from "@/lib/market/rank-boards";
import type { AssetType } from "@/lib/types";

/**
 * `/markets` 首屏榜单的服务端快照（FastAPI `/api/v1/ranks`）。
 *
 * 取数失败/超时一律返回空榜单，让客户端照常自己拉，不拖慢首屏。
 */

export type MarketsFirstScreen = {
  boards: RankBoards;
  /** 快照时间（ISO）；降级时为 null。 */
  asOf: string | null;
};

/** 三榜一瞥条数，与 useMarketBoards 的 limit=7 对齐。 */
const BOARD_LIMIT = 7;

async function fetchFirstScreen(assetType: AssetType): Promise<MarketsFirstScreen> {
  try {
    const data = await fetchServerRankBoards(assetType, BOARD_LIMIT);
    const boards = data.boards ?? emptyBoards();
    const hasAny =
      boards.hot.length > 0 ||
      boards.gainers.length > 0 ||
      boards.losers.length > 0;
    return hasAny
      ? { boards, asOf: new Date().toISOString() }
      : { boards: emptyBoards(), asOf: null };
  } catch (err) {
    console.warn(
      "[markets-first-screen] FastAPI ranks failed:",
      err instanceof Error ? err.message : err,
    );
    return { boards: emptyBoards(), asOf: null };
  }
}

/** 60s 缓存，与 `/markets` 的 revalidate 对齐。 */
export const getMarketsFirstScreen = unstable_cache(
  fetchFirstScreen,
  ["markets-first-screen-v2"],
  { revalidate: 60 },
);
