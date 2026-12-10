import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Terminal as XTerm, type ITheme } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import "./terminal.css";
import { cn } from "@/shared/lib/utils";

export interface TerminalHandle {
  write: (data: string) => void;
  clear: () => void;
  /** Empties the screen and anything waiting to be written, for a replay from the start. */
  reset: () => void;
  focus: () => void;
  /** Selects the `count` logical lines (a wrapped line counts once) just above the cursor's line. */
  selectAbove: (count: number) => void;
}

/** The selected text and where it starts, in pixels from the terminal box's top left (the top of its first row). */
export interface TerminalSelection {
  text: string;
  lines: number;
  at: { x: number; y: number };
  /** The terminal box's width, so an action placed at `at` can stay inside it. */
  width: number;
}

interface TerminalProps {
  /** Written once on mount, ANSI allowed (fixtures, a replayed log). */
  transcript?: string;
  /** Every key the user types, raw; a socket sends it on. */
  onData?: (data: string) => void;
  /** Columns and rows after each fit, for the TTY's size. */
  onResize?: (size: { cols: number; rows: number }) => void;
  /** Accessible name of the terminal region. */
  label: string;
  className?: string;
  fontSize?: number;
  readOnly?: boolean;
  /** The selection whenever it changes; null once it is cleared. */
  onSelection?: (selection: TerminalSelection | null) => void;
}

const css = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
};

/** The terminal palette: the brand's ink as the ground, ANSI colours tuned to sit on it at AA contrast. */
function theme(): ITheme {
  return {
    background: css("--color-ink", "#16143a"),
    foreground: "#e6e5f5",
    cursor: css("--color-pop", "#84cc16"),
    cursorAccent: css("--color-ink", "#16143a"),
    selectionBackground: "rgba(129, 120, 255, 0.35)",
    black: "#2a2852",
    red: "#ff7b7b",
    green: "#9be15d",
    yellow: "#ffd166",
    blue: "#8ab4ff",
    magenta: "#d6a2ff",
    cyan: "#6fe3e1",
    white: "#e6e5f5",
    brightBlack: "#8f8db3",
    brightRed: "#ffa3a3",
    brightGreen: "#b8f07f",
    brightYellow: "#ffe09a",
    brightBlue: "#b3cdff",
    brightMagenta: "#e6c4ff",
    brightCyan: "#9ff0ee",
    brightWhite: "#ffffff",
  };
}

/**
 * xterm.js in the app's look. It fits its box on every resize; text comes from `transcript` or `ref.write`, keys go
 * out through `onData`. The page around it decides the connection.
 */
export const Terminal = forwardRef<TerminalHandle, TerminalProps>(function Terminal({ transcript, onData, onResize, label, className, fontSize = 13, readOnly, onSelection }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const term = useRef<XTerm | null>(null);
  const unwritten = useRef<string[]>([]);
  const data = useRef(onData);
  const resize = useRef(onResize);
  const selected = useRef(onSelection);
  const box = useRef<HTMLDivElement>(null);
  data.current = onData;
  resize.current = onResize;
  selected.current = onSelection;

  useImperativeHandle(ref, () => ({
    // text that arrives before xterm is open waits for it
    write: (d) => (term.current ? term.current.write(d) : unwritten.current.push(d)),
    clear: () => term.current?.clear(),
    reset: () => { unwritten.current = []; term.current?.reset(); },
    focus: () => term.current?.focus(),
    selectAbove: (count) => {
      const x = term.current;
      if (!x) return;
      const buf = x.buffer.active;
      const cursor = buf.baseY + buf.cursorY;
      let start = cursor;
      for (let left = count; left > 0 && start > 0;) {
        start -= 1;
        if (!buf.getLine(start)?.isWrapped) left -= 1;
      }
      x.selectLines(start, cursor - 1);
    },
  }), []);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let t: XTerm | null = null;
    let cleanup = () => {};
    // opened a frame late: a strict-mode remount disposes the first terminal before xterm's renderer has laid out
    const frame = requestAnimationFrame(() => {
      const x = new XTerm({
        theme: theme(),
        fontFamily: css("--font-code", "ui-monospace, Menlo, monospace"),
        fontSize,
        lineHeight: 1.35,
        cursorBlink: !readOnly,
        cursorStyle: "bar",
        disableStdin: Boolean(readOnly),
        scrollback: 5000,
        screenReaderMode: false,
        allowProposedApi: false,
      });
      t = x;
      const fit = new FitAddon();
      x.loadAddon(fit);
      x.open(el);
      term.current = x;
      // the scroller is not a tab stop: the input textarea is the terminal's one focus
      x.element?.querySelector(".xterm-viewport")?.setAttribute("tabindex", "-1");
      const sub = x.onData((d) => data.current?.(d));
      // where the selection ends, from xterm's cell grid to pixels inside the padded box
      const sel = x.onSelectionChange(() => {
        const text = x.getSelection().replace(/\s+$/, "");
        const pos = x.getSelectionPosition();
        const screen = el.querySelector<HTMLElement>(".xterm-screen");
        if (!text || !pos || !screen || !box.current) { selected.current?.(null); return; }
        const cellH = screen.clientHeight / x.rows;
        const cellW = screen.clientWidth / x.cols;
        const offset = screen.getBoundingClientRect();
        const outer = box.current.getBoundingClientRect();
        const row = Math.max(0, pos.start.y - x.buffer.active.viewportY);
        selected.current?.({
          text,
          lines: text.split("\n").length,
          at: { x: offset.left - outer.left + Math.min(pos.start.x, x.cols) * cellW, y: offset.top - outer.top + row * cellH },
          width: outer.width,
        });
      });
      const refit = () => {
        if (!el.clientWidth || !el.clientHeight) return;
        try { fit.fit(); resize.current?.({ cols: x.cols, rows: x.rows }); } catch { /* not laid out yet */ }
      };
      refit();
      if (transcript) x.write(transcript);
      unwritten.current.splice(0).forEach((d) => x.write(d));
      const ro = new ResizeObserver(refit);
      ro.observe(el);
      cleanup = () => { ro.disconnect(); sub.dispose(); sel.dispose(); };
    });
    return () => {
      cancelAnimationFrame(frame);
      cleanup();
      t?.dispose();
      term.current = null;
    };
    // the transcript is written once; a new one remounts through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontSize, readOnly]);

  return <div ref={box} role="region" aria-label={label} className={cn("cinx-terminal min-h-0 min-w-0 overflow-hidden bg-ink p-2", className)}><div ref={host} className="size-full" /></div>;
});
