import React, { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { Decoration, EditorView, keymap, MatchDecorator, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { lintGutter, setDiagnostics, type Diagnostic } from "@codemirror/lint";

export type CodeEditorLanguage = "html" | "css" | "js" | "text" | "cv";

const cvTokens = new MatchDecorator({
  regexp: /^#{1,3} .+|^@\w+|^- |\[[^\]]+\]\([^)]+\)|\*\*.+?\*\*|^ *%.*|\\[a-zA-Z]+\*?|[{}]/g,
  decoration: ([token]) => Decoration.mark({
    class: token.trimStart().startsWith("%") ? "cv-comment" : token.startsWith("\\") ? "cv-job" :
      token.startsWith("###") ? "cv-job" : token.startsWith("@") ? "cv-meta" :
      token.startsWith("-") ? "cv-bullet" : "cv-heading",
  }),
});

export interface CodeEditorIssue {
  line?: number;
  column?: number;
  severity: "error" | "warning" | "info";
  message: string;
}

export interface CodeEditorJump {
  line: number;
  column?: number;
  nonce: number;
}

const languages = {
  cv: () => ViewPlugin.fromClass(class {
    decorations;
    constructor(view: EditorView) { this.decorations = cvTokens.createDeco(view); }
    update(change: ViewUpdate) { this.decorations = cvTokens.updateDeco(change, this.decorations); }
  }, { decorations: plugin => plugin.decorations }),
  html: () => html(),
  css: () => css(),
  js: () => javascript(),
  text: () => [],
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function buildDiagnostics(view: EditorView, issues: CodeEditorIssue[]): Diagnostic[] {
  const doc = view.state.doc;
  const diagnostics: Diagnostic[] = [];
  for (const issue of issues) {
    const lineNumber = clamp(Math.trunc(issue.line ?? 1), 1, doc.lines);
    const line = doc.line(lineNumber);
    const text = line.text;
    let offset = 0;
    if (issue.column && issue.column > 1) {
      offset = clamp(Math.trunc(issue.column) - 1, 0, Math.max(0, text.length - 1));
    } else if (!issue.column) {
      const first = text.search(/\S/);
      offset = first >= 0 ? first : 0;
    }
    const from = clamp(line.from + offset, line.from, line.to);
    const to = Math.min(line.to, from + (text.slice(offset).match(/^[\w$]+/)?.[0].length ?? 1));
    diagnostics.push({
      from,
      to,
      severity: issue.severity,
      message: issue.message,
      source: "VELYXORA",
    });
  }
  return diagnostics;
}

/**
 * Shared CodeMirror surface used by the SQL, SVG and Web Studio editors.
 * It always exposes numbered lines, active-line/bracket matching and a lint
 * gutter; diagnostics can be jumped to by line/column from the parent panel.
 */
export function CodeEditor({
  value,
  onChange,
  ariaLabel,
  language = "text",
  issues = [],
  jump = null,
  lineWrapping = true,
  editorRef,
  onCursor,
  className = "h-full min-w-0 overflow-hidden",
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  language?: CodeEditorLanguage;
  issues?: CodeEditorIssue[];
  jump?: CodeEditorJump | null;
  lineWrapping?: boolean;
  editorRef?: React.MutableRefObject<EditorView | null>;
  onCursor?: (position: string) => void;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const initial = useRef(value);
  const current = useRef<EditorView | null>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const cursorRef = useRef(onCursor);
  cursorRef.current = onCursor;
  const ariaRef = useRef(ariaLabel);
  ariaRef.current = ariaLabel;

  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: initial.current,
      extensions: [
        basicSetup,
        oneDark,
        languages[language](),
        keymap.of([indentWithTab]),
        ...(lineWrapping ? [EditorView.lineWrapping] : []),
        lintGutter(),
        EditorView.contentAttributes.of({ "aria-label": ariaRef.current }),
        EditorView.theme({
          "&": { height: "100%", fontSize: "13px" },
          ".cm-scroller": { overflow: "auto", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
          ".cm-content": { paddingBlock: "10px" },
          ".cm-gutters": { borderRight: "1px solid rgba(255,255,255,.06)" },
          ".cm-lintRange-error": { backgroundImage: "none", textDecoration: "underline wavy #fb7185", backgroundColor: "rgba(251,113,133,.08)" },
          ".cm-lintRange-warning": { backgroundImage: "none", textDecoration: "underline wavy #fbbf24", backgroundColor: "rgba(251,191,36,.07)" },
          ".cm-lintRange-info": { backgroundImage: "none", textDecoration: "underline dotted #7dd3fc" },
        }),
        EditorView.updateListener.of((change) => {
          if (change.docChanged) changeRef.current(change.state.doc.toString());
          if (cursorRef.current && (change.selectionSet || change.docChanged)) {
            const pos = change.state.selection.main.head;
            const line = change.state.doc.lineAt(pos);
            cursorRef.current(`Lín. ${line.number}, col. ${pos - line.from + 1}`);
          }
        }),
      ],
    });
    current.current = view;
    if (editorRef) editorRef.current = view;
    return () => {
      if (editorRef) editorRef.current = null;
      current.current = null;
      view.destroy();
    };
  }, [language, lineWrapping, editorRef]);

  useEffect(() => {
    const view = current.current;
    if (!view) return;
    if (view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    }
    view.dispatch(setDiagnostics(view.state, buildDiagnostics(view, issues)));
  }, [value, issues, language, lineWrapping]);

  useEffect(() => {
    const view = current.current;
    if (!view || !jump) return;
    const doc = view.state.doc;
    const line = doc.line(clamp(Math.trunc(jump.line), 1, doc.lines));
    const offset = jump.column && jump.column > 1
      ? clamp(Math.trunc(jump.column) - 1, 0, line.length)
      : 0;
    const anchor = clamp(line.from + offset, line.from, line.to);
    view.dispatch({
      selection: { anchor },
      effects: EditorView.scrollIntoView(anchor, { y: "center" }),
    });
    view.focus();
    view.dom.scrollIntoView({block:'nearest'});
  }, [jump]);

  return <div ref={host} className={className} />;
}
