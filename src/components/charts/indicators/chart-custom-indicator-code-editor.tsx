"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { EditorState } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import {
  linter,
  lintGutter,
  setDiagnostics,
  type Diagnostic,
} from "@codemirror/lint";
import { userIndicatorCompletionExtensions } from "@/components/charts/indicators/chart-custom-indicator-completions";
import { diagnosticSpanForUserIndicatorError } from "@/components/charts/indicators/chart-custom-indicator-diagnostics";
import { validateUserIndicatorSourceAsync } from "@/components/charts/indicators/user-indicator-worker-client";

export type ChartCustomIndicatorCodeEditorHandle = {
  undo: () => void;
  redo: () => void;
};

type HistoryState = { canUndo: boolean; canRedo: boolean };

type Props = {
  value: string;
  onChange: (next: string) => void;
  /** External diagnostics (e.g. after Save); clears on successful debounce. */
  error?: { message: string; line?: number; column?: number } | null;
  className?: string;
  onHistoryChange?: (state: HistoryState) => void;
};

function toDiagnostics(
  doc: EditorState["doc"],
  error: { message: string; line?: number; column?: number } | null | undefined,
): Diagnostic[] {
  if (!error?.message) return [];
  const { from, to } = diagnosticSpanForUserIndicatorError(doc, error);
  return [
    {
      from,
      to,
      severity: "error",
      message: error.message,
    },
  ];
}

function historyStateOf(state: EditorState): HistoryState {
  return {
    canUndo: undoDepth(state) > 0,
    canRedo: redoDepth(state) > 0,
  };
}

const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "12px",
    backgroundColor: "var(--panel)",
  },
  ".cm-scroller": {
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    lineHeight: "1.55",
  },
  ".cm-content": {
    caretColor: "var(--foreground)",
    color: "var(--foreground)",
    padding: "8px 0",
  },
  ".cm-gutters": {
    backgroundColor: "var(--surface-2)",
    color: "var(--muted)",
    border: "none",
    borderRight: "1px solid var(--aw-hairline, var(--border))",
  },
  ".cm-activeLine": {
    backgroundColor: "color-mix(in srgb, var(--brand) 6%, transparent)",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "color-mix(in srgb, var(--brand) 8%, transparent)",
  },
  "&.cm-focused": { outline: "none" },
});

/** CodeMirror editor with api completions + lint diagnostics. */
export const ChartCustomIndicatorCodeEditor = forwardRef<
  ChartCustomIndicatorCodeEditorHandle,
  Props
>(function ChartCustomIndicatorCodeEditor(
  { value, onChange, error, className, onHistoryChange },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onHistoryRef = useRef(onHistoryChange);
  onHistoryRef.current = onHistoryChange;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const applyingExternal = useRef(false);

  useImperativeHandle(ref, () => ({
    undo: () => {
      const view = viewRef.current;
      if (!view) return;
      undo(view);
      onHistoryRef.current?.(historyStateOf(view.state));
    },
    redo: () => {
      const view = viewRef.current;
      if (!view) return;
      redo(view);
      onHistoryRef.current?.(historyStateOf(view.state));
    },
  }));

  useEffect(() => {
    if (!hostRef.current || viewRef.current) return;

    const lintSource = linter(
      async (view) => {
        const src = view.state.doc.toString();
        const result = await validateUserIndicatorSourceAsync(src);
        if (result.ok) return [];
        return toDiagnostics(view.state.doc, {
          message: result.error ?? "Invalid",
          line: result.line,
          column: result.column,
        });
      },
      { delay: 400 },
    );

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        javascript(),
        lintGutter(),
        lintSource,
        ...userIndicatorCompletionExtensions(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        editorTheme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onHistoryRef.current?.(historyStateOf(update.state));
          }
          if (!update.docChanged || applyingExternal.current) return;
          const next = update.state.doc.toString();
          if (next === valueRef.current) return;
          valueRef.current = next;
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(() => {
            onChangeRef.current(next);
          }, 120);
        }),
        EditorView.lineWrapping,
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    onHistoryRef.current?.(historyStateOf(view.state));

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; value sync handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (cur === value) return;
    applyingExternal.current = true;
    view.dispatch({
      changes: { from: 0, to: cur.length, insert: value },
    });
    valueRef.current = value;
    applyingExternal.current = false;
    onHistoryRef.current?.(historyStateOf(view.state));
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    applyingExternal.current = true;
    view.dispatch(
      setDiagnostics(view.state, toDiagnostics(view.state.doc, error)),
    );
    applyingExternal.current = false;
  }, [error]);

  return (
    <div
      ref={hostRef}
      className={`min-h-0 flex-1 overflow-hidden border border-[var(--aw-hairline,var(--border))] ${className ?? ""}`}
    />
  );
});
