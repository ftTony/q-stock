import type { Quote } from "@/lib/types";

export type RankBoards = {
  hot: Quote[];
  gainers: Quote[];
  losers: Quote[];
};

export type RankBoardsResult = {
  boards: RankBoards;
  source: string;
  degraded?: boolean;
};

export function emptyBoards(): RankBoards {
  return { hot: [], gainers: [], losers: [] };
}
