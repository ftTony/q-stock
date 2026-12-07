import type {
  EarningsCalendarRow,
  EarningsMetric,
  EarningsSurprise,
} from "@/components/market/earnings-panel";
import type { CompanyOfficer, CompanyProfile } from "@/lib/company";
import type {
  CommentRow,
  NewsRow,
  PressRow,
  SymbolTab,
} from "@/components/symbol/tabs/symbol-tabs-panel";
import type { SymbolSentiment } from "@/components/symbol/quote/symbol-sentiment-chip";
import type { EarningsStatement } from "@/lib/earnings/types";

export const TAB_LOADING: ReadonlySet<SymbolTab> = new Set([
  "news",
  "fundamentals",
  "press",
  "comments",
  "officers",
]);

export type CompanyCachePayload = {
  profile: CompanyProfile | null;
  officers: CompanyOfficer[];
  degraded?: boolean;
};

export type EarningsCachePayload = {
  surprises: EarningsSurprise[];
  upcoming: EarningsCalendarRow[];
  recent: EarningsCalendarRow[];
  metrics: EarningsMetric[];
  statement: EarningsStatement | null;
  balance: EarningsStatement | null;
  cashflow: EarningsStatement | null;
  degraded?: boolean;
};

export type NewsCachePayload = {
  news: NewsRow[];
  degraded?: boolean;
};

export type PressCachePayload = {
  press: PressRow[];
  degraded?: boolean;
};

export type SymbolTabDataState = {
  news: NewsRow[];
  earnings: EarningsSurprise[];
  earningsUpcoming: EarningsCalendarRow[];
  earningsRecent: EarningsCalendarRow[];
  earningsMetrics: EarningsMetric[];
  earningsStatement: EarningsStatement | null;
  earningsBalance: EarningsStatement | null;
  earningsCashflow: EarningsStatement | null;
  earningsLoading: boolean;
  press: PressRow[];
  comments: CommentRow[];
  company: CompanyProfile | null;
  officers: CompanyOfficer[];
  tabLoading: boolean;
  /** False until first news fetch settles (incl. silent prefetch). */
  newsReady: boolean;
  pressReady: boolean;
  commentsReady: boolean;
  sentiment: SymbolSentiment;
  degraded: boolean;
};

export type SymbolTabDataAction =
  | { type: "reset" }
  | { type: "reset-degraded" }
  | { type: "set-tab-loading"; value: boolean }
  | { type: "set-earnings-loading"; value: boolean }
  | { type: "set-news"; news: NewsRow[]; degraded: boolean }
  | {
      type: "set-earnings";
      earnings: EarningsSurprise[];
      upcoming: EarningsCalendarRow[];
      recent: EarningsCalendarRow[];
      metrics: EarningsMetric[];
      statement: EarningsStatement | null;
      balance: EarningsStatement | null;
      cashflow: EarningsStatement | null;
      degraded: boolean;
    }
  | { type: "set-earnings-metrics"; metrics: EarningsMetric[] }
  | {
      type: "set-company";
      company: CompanyProfile | null;
      officers: CompanyOfficer[];
      degraded: boolean;
    }
  | { type: "set-press"; press: PressRow[]; degraded: boolean }
  | { type: "set-comments"; comments: CommentRow[] }
  | { type: "set-sentiment"; sentiment: SymbolSentiment };

export const INITIAL_SYMBOL_TAB_DATA: SymbolTabDataState = {
  news: [],
  earnings: [],
  earningsUpcoming: [],
  earningsRecent: [],
  earningsMetrics: [],
  earningsStatement: null,
  earningsBalance: null,
  earningsCashflow: null,
  earningsLoading: false,
  press: [],
  comments: [],
  company: null,
  officers: [],
  tabLoading: false,
  newsReady: false,
  pressReady: false,
  commentsReady: false,
  sentiment: null,
  degraded: false,
};

export function symbolTabDataReducer(
  state: SymbolTabDataState,
  action: SymbolTabDataAction,
): SymbolTabDataState {
  switch (action.type) {
    case "reset":
      return INITIAL_SYMBOL_TAB_DATA;
    case "reset-degraded":
      return { ...state, degraded: false };
    case "set-tab-loading":
      return { ...state, tabLoading: action.value };
    case "set-earnings-loading":
      return { ...state, earningsLoading: action.value };
    case "set-news":
      return {
        ...state,
        news: action.news,
        degraded: action.degraded,
        newsReady: true,
      };
    case "set-earnings":
      return {
        ...state,
        earnings: action.earnings,
        earningsUpcoming: action.upcoming,
        earningsRecent: action.recent,
        earningsMetrics: action.metrics,
        earningsStatement: action.statement,
        earningsBalance: action.balance,
        earningsCashflow: action.cashflow,
        degraded: state.degraded || action.degraded,
      };
    case "set-earnings-metrics":
      return { ...state, earningsMetrics: action.metrics };
    case "set-company":
      return {
        ...state,
        company: action.company,
        officers: action.officers,
        degraded: state.degraded || action.degraded,
      };
    case "set-press":
      return {
        ...state,
        press: action.press,
        degraded: action.degraded,
        pressReady: true,
      };
    case "set-comments":
      return { ...state, comments: action.comments, commentsReady: true };
    case "set-sentiment":
      return { ...state, sentiment: action.sentiment };
  }
}
