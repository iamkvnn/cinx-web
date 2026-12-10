import { useEffect, useRef } from "react";

export interface EditorKeyActions {
  palette: () => void;
  filter: () => void;
  save: () => void;
  saveNext: () => void;
  toggleFocus: () => void;
  exitFocus: () => void;
  keys: () => void;
  add: () => void;
  rename: () => void;
  remove: () => void;
  nextEmpty: () => void;
  nextLesson: () => void;
  /** ↑ / ↓ with nothing focused */
  step: (dir: -1 | 1) => void;
  focusMode: boolean;
}

const EDITABLE = "input, textarea, select, [contenteditable=''], [contenteditable='true']";

/** Editor shortcuts, inert in text fields except ⌘S/⌘↵/⌘K/Esc; a capture listener so ⌘K beats the studio search. */
export function useEditorKeys(actions: EditorKeyActions) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });

  useEffect(() => {
    let leader = 0;
    function onKeyDown(e: KeyboardEvent) {
      const a = latest.current;
      const target = e.target as HTMLElement | null;
      const editing = Boolean(target?.closest(EDITABLE));
      const modal = Boolean(document.querySelector("[aria-modal='true'], [role='dialog'][data-state='open']"));
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "k") {
        if (modal) return;
        e.preventDefault();
        e.stopPropagation();
        a.palette();
        return;
      }
      if (modal) return;
      if (mod && key === "s") {
        e.preventDefault();
        a.save();
        return;
      }
      if (mod && e.key === "Enter") {
        e.preventDefault();
        a.saveNext();
        return;
      }
      if (e.key === "Escape") {
        if (a.focusMode && !editing) a.exitFocus();
        return;
      }
      if (editing || mod || e.altKey) return;

      const inTree = Boolean(target?.closest("[role='tree']"));
      if (e.key === "/") {
        e.preventDefault();
        a.filter();
      } else if (e.key === "?") {
        e.preventDefault();
        a.keys();
      } else if (key === "f" && !e.shiftKey) {
        e.preventDefault();
        a.toggleFocus();
      } else if (key === "n" && leader && Date.now() - leader < 1200) {
        e.preventDefault();
        leader = 0;
        a.nextEmpty();
      } else if (key === "g") {
        leader = Date.now();
      } else if (key === "n") {
        e.preventDefault();
        a.add();
      } else if (key === "j") {
        e.preventDefault();
        a.nextLesson();
      } else if (!inTree && (e.key === "F2" || e.key === "Delete" || e.key === "Backspace")) {
        // the tree handles these itself when a row has focus; here a lesson is open and nothing is focused
        if (target === document.body || target === null) {
          e.preventDefault();
          if (e.key === "F2") a.rename();
          else a.remove();
        }
      } else if (!inTree && (e.key === "ArrowUp" || e.key === "ArrowDown") && (target === document.body || target === null)) {
        e.preventDefault();
        a.step(e.key === "ArrowUp" ? -1 : 1);
      }
      if (key !== "g") leader = 0;
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
}
