import {
  autocompletion,
  completionKeymap,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { keymap } from "@codemirror/view";

const API_METHODS: Completion[] = [
  { label: "close", type: "method", detail: "(bars) → series" },
  { label: "open", type: "method", detail: "(bars) → series" },
  { label: "high", type: "method", detail: "(bars) → series" },
  { label: "low", type: "method", detail: "(bars) → series" },
  { label: "volume", type: "method", detail: "(bars) → series" },
  { label: "hl2", type: "method", detail: "(bars) → series" },
  { label: "hlc3", type: "method", detail: "(bars) → series" },
  { label: "sma", type: "method", detail: "(series, period)" },
  { label: "ema", type: "method", detail: "(series, period)" },
  { label: "highest", type: "method", detail: "(series, period)" },
  { label: "lowest", type: "method", detail: "(series, period)" },
  { label: "change", type: "method", detail: "(series, period?)" },
  { label: "roc", type: "method", detail: "(series, period)" },
  { label: "atr", type: "method", detail: "(bars, period)" },
  { label: "lines", type: "method", detail: "(bars, map)" },
  { label: "len", type: "method", detail: "deprecated" },
];

const BAR_FIELDS: Completion[] = [
  { label: "open", type: "property" },
  { label: "high", type: "property" },
  { label: "low", type: "property" },
  { label: "close", type: "property" },
  { label: "volume", type: "property" },
];

const TOP_LEVEL: Completion[] = [
  {
    label: "meta",
    type: "keyword",
    detail: "pane + figures",
    apply: `export const meta = {\n  pane: "separate",\n  figures: [{ key: "v", title: "V: ", type: "line" }],\n};\n`,
  },
  {
    label: "calc",
    type: "function",
    detail: "calc(bars, api)",
    apply: `export function calc(bars, api) {\n  const c = api.close(bars);\n  return api.lines(bars, { v: api.sma(c, 20) });\n}\n`,
  },
  { label: "export", type: "keyword" },
  { label: "bars", type: "variable" },
  { label: "api", type: "variable" },
];

function completeUserIndicator(
  context: CompletionContext,
): CompletionResult | null {
  const api = context.matchBefore(/api\.\w*/);
  if (api) {
    const dot = api.text.indexOf(".");
    return {
      from: api.from + dot + 1,
      options: API_METHODS,
      validFor: /^\w*$/,
    };
  }

  const bar = context.matchBefore(/bars(?:\[[^\]]*\])?\.\w*/);
  if (bar) {
    const dot = bar.text.lastIndexOf(".");
    return {
      from: bar.from + dot + 1,
      options: BAR_FIELDS,
      validFor: /^\w*$/,
    };
  }

  const word = context.matchBefore(/\w+/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return {
    from: word.from,
    options: TOP_LEVEL,
    validFor: /^\w*$/,
  };
}

/** Autocomplete extensions for the fixed user-indicator API. */
export function userIndicatorCompletionExtensions() {
  return [
    autocompletion({ override: [completeUserIndicator] }),
    keymap.of(completionKeymap),
  ];
}
