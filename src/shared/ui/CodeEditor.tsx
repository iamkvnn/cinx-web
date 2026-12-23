import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Compartment, EditorState, StateField, type Extension, type Text } from "@codemirror/state";
import { Decoration, EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, placeholder as placeholderExt, type DecorationSet } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, HighlightStyle, indentOnInput, StreamLanguage, syntaxHighlighting, type StringStream } from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { tags } from "@lezer/highlight";
import { cn } from "@/shared/lib/utils";
import type { LineRange } from "@/shared/lib/lab-markers";

export type CodeLanguage = "python" | "javascript" | "jsx" | "typescript" | "tsx" | "java" | "cpp" | "sql" | "shell" | "plain";

const SHELL_KEYWORDS = new Set(["if", "then", "else", "elif", "fi", "for", "while", "until", "do", "done", "case", "esac", "in", "function", "return", "exit", "set", "local", "export", "source", "echo", "cd", "test", "unset"]);

interface ShellState { heredoc: string | null }

/** A small bash tokenizer: comments, quotes, $variables, keywords, and the body of a heredoc as one string. */
const shellLanguage = StreamLanguage.define<ShellState>({
  startState: () => ({ heredoc: null }),
  token(stream: StringStream, state: ShellState) {
    if (state.heredoc !== null) {
      if (stream.sol() && stream.match(new RegExp(`^${state.heredoc}\\s*$`))) { state.heredoc = null; return "keyword"; }
      stream.skipToEnd();
      return "string";
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^#.*/)) return "comment";
    const doc = stream.match(/^<<-?\s*['"]?(\w+)['"]?/) as RegExpMatchArray | null;
    if (doc) { state.heredoc = doc[1]; return "operator"; }
    const quote = stream.peek();
    if (quote === '"' || quote === "'") {
      stream.next();
      while (!stream.eol()) { const ch = stream.next(); if (ch === "\\" && quote === '"') stream.next(); else if (ch === quote) break; }
      return "string";
    }
    if (stream.match(/^\$(\{[^}]*\}|\(|\w+|[?#@*!$])/)) return "variableName";
    if (stream.match(/^\d+/)) return "number";
    if (stream.match(/^(&&|\|\||[|;&<>]+)/)) return "operator";
    if (stream.match(/^[\w./~:=@%+-]+/)) return SHELL_KEYWORDS.has(stream.current()) ? "keyword" : null;
    stream.next();
    return null;
  },
  languageData: { commentTokens: { line: "#" } },
});

/** The language pack, loaded on demand so a page without code never downloads a parser. */
async function languageOf(language: CodeLanguage): Promise<Extension> {
  switch (language) {
    case "python": return (await import("@codemirror/lang-python")).python();
    case "javascript": return (await import("@codemirror/lang-javascript")).javascript();
    case "jsx": return (await import("@codemirror/lang-javascript")).javascript({ jsx: true });
    case "typescript": return (await import("@codemirror/lang-javascript")).javascript({ typescript: true });
    case "tsx": return (await import("@codemirror/lang-javascript")).javascript({ typescript: true, jsx: true });
    case "java": return (await import("@codemirror/lang-java")).java();
    case "cpp": return (await import("@codemirror/lang-cpp")).cpp();
    case "sql": return (await import("@codemirror/lang-sql")).sql();
    case "shell": return shellLanguage.extension;
    default: return [];
  }
}

// colours come from the design tokens, so the editor follows the area (learner, Studio) it sits in
const lightHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: "var(--color-brand)", fontWeight: "600" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--color-ok-strong)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--color-warn-strong)" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "var(--color-fg-subtle)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "var(--color-ai)" },
  { tag: [tags.typeName, tags.className], color: "var(--color-bad-strong)" },
  { tag: tags.definition(tags.variableName), color: "var(--color-fg)", fontWeight: "600" },
]);
const darkHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: "#a5b4fc", fontWeight: "600" },
  { tag: [tags.string, tags.special(tags.string)], color: "#bef264" },
  { tag: [tags.number, tags.bool, tags.null], color: "#fcd34d" },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: "#8b8aa8", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: "#c4b5fd" },
  { tag: [tags.typeName, tags.className], color: "#fda4af" },
]);

function themeOf(tone: "light" | "dark", minHeight: string): Extension {
  const dark = tone === "dark";
  const ring = dark ? "rgba(165,180,252,.55)" : "color-mix(in srgb, var(--color-brand) 45%, transparent)";
  return [
    EditorView.theme({
      "&": { height: "100%", minHeight, borderRadius: "inherit", fontSize: "13.5px", backgroundColor: dark ? "var(--color-ink)" : "var(--color-surface)", color: dark ? "#ecebff" : "var(--color-fg)" },
      // the scroller fills the editor, so a short text leaves no gap under the focus ring
      ".cm-scroller": { flexGrow: "1", backgroundColor: dark ? "var(--color-ink)" : "var(--color-surface)", fontFamily: "var(--font-code)", lineHeight: "1.65", overflow: "auto", borderRadius: "inherit", scrollbarWidth: "thin", scrollbarColor: `${dark ? "rgba(255,255,255,.22)" : "color-mix(in srgb, var(--color-fg) 22%, transparent)"} transparent` },
      ".cm-content": { padding: "12px 0", caretColor: dark ? "#bef264" : "var(--color-brand)" },
      // the scroller's own colour, opaque: a line scrolled sideways slides under the numbers, focused or not
      ".cm-gutters": { backgroundColor: "inherit", border: "none", color: dark ? "#6f6d92" : "var(--color-fg-subtle)", paddingLeft: "6px" },
      ".cm-activeLine": { backgroundColor: dark ? "rgba(255,255,255,.04)" : "color-mix(in srgb, var(--color-brand) 5%, transparent)" },
      ".cm-activeLineGutter": { backgroundColor: "transparent", color: dark ? "#ecebff" : "var(--color-fg)" },
      // the focus ring sits on the scroller, inset and round with the frame's corners (the radius is inherited from the host)
      "&.cm-focused": { outline: "none" },
      // focus: the code area takes a faint tint, and a ring is laid over everything (the sticky gutter would hide an outline)
      "& .cm-scroller:focus-within": { backgroundColor: dark ? "#1b1946" : "color-mix(in srgb, var(--color-brand) 3%, var(--color-surface))" },
      "&.cm-focused::after": { content: "\"\"", position: "absolute", inset: "0", borderRadius: "inherit", boxShadow: `inset 0 0 0 2px ${ring}`, pointerEvents: "none", zIndex: "300" },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: dark ? "rgba(165,180,252,.28)" : "color-mix(in srgb, var(--color-brand) 18%, transparent)" },
      ".cm-cursor": { borderLeftColor: dark ? "#bef264" : "var(--color-brand)", borderLeftWidth: "2px" },
      ".cm-matchingBracket": { backgroundColor: dark ? "rgba(190,242,100,.18)" : "var(--color-brand-subtle)", outline: "none" },
      ".cm-placeholder": { color: dark ? "#6f6d92" : "var(--color-fg-subtle)" },
      // lines a caller tints through `lineClasses` (the solution markers of a project lab)
      ".cm-marker-line": { backgroundColor: dark ? "rgba(165,180,252,.16)" : "color-mix(in srgb, var(--color-brand) 11%, transparent)" },
      // thin, quiet scrollbars instead of the platform's (a desktop mouse would draw 15px grey bars on both axes)
      ".cm-scroller::-webkit-scrollbar": { width: "8px", height: "8px" },
      ".cm-scroller::-webkit-scrollbar-thumb": { backgroundColor: dark ? "rgba(255,255,255,.22)" : "color-mix(in srgb, var(--color-fg) 22%, transparent)", borderRadius: "8px", border: "2px solid transparent", backgroundClip: "content-box" },
      ".cm-scroller::-webkit-scrollbar-corner": { backgroundColor: "transparent" },
      ".cm-marker-body": { boxShadow: `inset 3px 0 0 ${dark ? "rgba(165,180,252,.55)" : "color-mix(in srgb, var(--color-brand) 40%, transparent)"}`, backgroundColor: dark ? "rgba(165,180,252,.06)" : "color-mix(in srgb, var(--color-brand) 4%, transparent)" },
    }, { dark }),
    syntaxHighlighting(dark ? darkHighlight : lightHighlight),
  ];
}

/** A class per line from the whole text, kept in step with every edit. */
function lineClassesOf(fn: (lines: string[]) => (string | undefined)[]): Extension {
  const build = (doc: Text): DecorationSet => {
    const classes = fn(doc.toString().split("\n"));
    const ranges = [];
    for (let i = 1; i <= doc.lines; i++) {
      const c = classes[i - 1];
      if (c) ranges.push(Decoration.line({ class: c }).range(doc.line(i).from));
    }
    return Decoration.set(ranges);
  };
  return StateField.define<DecorationSet>({
    create: (state) => build(state.doc),
    update: (value, tr) => (tr.docChanged ? build(tr.state.doc) : value),
    provide: (field) => EditorView.decorations.from(field),
  });
}

export interface CodeEditorHandle {
  getValue(): string;
  /** Replaces the whole text (a language switch, "Khôi phục mã ban đầu"); undo can bring the old text back. */
  setValue(text: string): void;
  focus(): void;
  /** The lines of the selection or of the cursor; null while the cursor still sits untouched at the very start. */
  lineRange(): LineRange | null;
  /** The selected text, ranges joined by new lines; empty when nothing is selected. */
  getSelection(): string;
}

export interface CodeEditorProps {
  /** The first text; the editor is uncontrolled after that, so typing (Vietnamese IME included) never re-renders React. */
  defaultValue: string;
  language: CodeLanguage;
  onChange?: (text: string) => void;
  readOnly?: boolean;
  tone?: "light" | "dark";
  /** CSS length; the editor also fills its parent's height. */
  minHeight?: string;
  placeholder?: string;
  /** Fixed for the editor's life: a CSS class for each line of the text (`.cm-marker-line`, `.cm-marker-body` are styled). */
  lineClasses?: (lines: string[]) => (string | undefined)[];
  label: string;
  className?: string;
}

/** A code editor on CodeMirror 6: line numbers, brackets, Tab indents (Esc then Tab leaves), colours from the tokens. */
export const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { defaultValue, language, onChange, readOnly = false, tone = "light", minHeight = "12rem", placeholder, lineClasses, label, className },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const lang = useRef(new Compartment());
  const changed = useRef(onChange);
  useEffect(() => { changed.current = onChange; }, [onChange]);

  // one view per mount; tone, height and read-only are fixed for its life
  useEffect(() => {
    const state = EditorState.create({
      doc: defaultValue,
      extensions: [
        lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), history(), drawSelection(), indentOnInput(),
        bracketMatching(), closeBrackets(),
        keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
        EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly),
        EditorView.contentAttributes.of({ "aria-label": label, spellcheck: "false", autocorrect: "off", autocapitalize: "off" }),
        placeholder ? placeholderExt(placeholder) : [],
        lineClasses ? lineClassesOf(lineClasses) : [],
        themeOf(tone, minHeight),
        lang.current.of([]),
        EditorView.updateListener.of((update) => { if (update.docChanged) changed.current?.(update.state.doc.toString()); }),
      ],
    });
    const created = new EditorView({ state, parent: host.current! });
    view.current = created;
    return () => { created.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uncontrolled: later defaultValue changes go through setValue
  }, []);

  useEffect(() => {
    let live = true;
    void languageOf(language).then((ext) => { if (live) view.current?.dispatch({ effects: lang.current.reconfigure(ext) }); });
    return () => { live = false; };
  }, [language]);

  useImperativeHandle(ref, () => ({
    getValue: () => view.current?.state.doc.toString() ?? "",
    setValue: (text) => {
      const v = view.current;
      if (v) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } });
    },
    focus: () => view.current?.focus(),
    lineRange: () => {
      const v = view.current;
      const sel = v?.state.selection.main;
      if (!v || !sel || (sel.empty && sel.head === 0)) return null;
      const from = v.state.doc.lineAt(sel.from);
      const to = v.state.doc.lineAt(sel.to);
      // a selection dragged to the start of the next line does not take that line
      const last = !sel.empty && sel.to === to.from && to.number > from.number ? to.number - 1 : to.number;
      return { from: from.number - 1, to: last - 1, selected: !sel.empty };
    },
    getSelection: () => {
      const v = view.current;
      return v ? v.state.selection.ranges.filter((r) => !r.empty).map((r) => v.state.sliceDoc(r.from, r.to)).join("\n") : "";
    },
  }), []);

  // takes the frame's radius so the editor's focus ring follows its corners
  return <div ref={host} style={{ borderRadius: "inherit" }} className={cn("h-full min-w-0 overflow-hidden", className)} />;
});
