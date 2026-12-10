import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAgentStore } from "@/features/assistant";
import { selectCanUseAssistant, useAuthStore } from "@/features/auth";
import { cn } from "@/shared/lib/utils";

const MAX_QUOTE = 600;
const MIN_QUOTE = 3;

interface Pick {
  text: string;
  x: number;
  y: number;
}

/**
 * Wraps text a learner may select: a small "Hỏi CozX" button floats above the selection and sends the quote to the
 * tutor. A same-origin iframe inside (an article) is listened to as well; a cross-origin one cannot be read.
 */
export function AskSelection({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  const { t } = useTranslation("player");
  const allowed = useAuthStore(selectCanUseAssistant);
  const rootRef = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<Pick | null>(null);

  useEffect(() => {
    if (!allowed) return;
    const root = rootRef.current;
    if (!root) return;
    const cleanups: (() => void)[] = [];

    // read once the browser has settled the selection after a pointer or key release
    const read = (win: Window, frame?: HTMLIFrameElement) => {
      const sel = win.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return setPick(null);
      const range = sel.getRangeAt(0);
      if (!frame && !root.contains(range.commonAncestorContainer)) return setPick(null);
      const text = sel.toString().replace(/\s+/g, " ").trim();
      if (text.length < MIN_QUOTE) return setPick(null);
      const rect = range.getBoundingClientRect();
      const origin = frame?.getBoundingClientRect();
      setPick({ text: text.slice(0, MAX_QUOTE), x: (origin?.left ?? 0) + rect.left + rect.width / 2, y: (origin?.top ?? 0) + rect.top });
    };
    const listen = (win: Window, doc: Document, frame?: HTMLIFrameElement) => {
      const settle = () => window.setTimeout(() => read(win, frame), 0);
      const clear = () => { if (win.getSelection()?.isCollapsed) setPick(null); };
      doc.addEventListener("pointerup", settle);
      doc.addEventListener("keyup", settle);
      doc.addEventListener("selectionchange", clear);
      cleanups.push(() => {
        doc.removeEventListener("pointerup", settle);
        doc.removeEventListener("keyup", settle);
        doc.removeEventListener("selectionchange", clear);
      });
    };

    listen(window, document);
    for (const frame of Array.from(root.querySelectorAll("iframe"))) {
      const attach = () => {
        try {
          if (frame.contentWindow && frame.contentDocument) listen(frame.contentWindow, frame.contentDocument, frame);
        } catch {
          // cross-origin document: nothing to read
        }
      };
      attach();
      frame.addEventListener("load", attach);
      cleanups.push(() => frame.removeEventListener("load", attach));
    }
    const dismiss = () => setPick(null);
    window.addEventListener("scroll", dismiss, { passive: true });
    cleanups.push(() => window.removeEventListener("scroll", dismiss));
    return () => cleanups.forEach((fn) => fn());
  }, [allowed]);

  function ask() {
    if (!pick) return;
    useAgentStore.getState().ask(t("ask.prompt", { title, quote: pick.text }));
    window.getSelection()?.removeAllRanges();
    setPick(null);
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {children}
      {pick ? (
        <button
          type="button"
          // keeps the selection alive through the press
          onMouseDown={(event) => event.preventDefault()}
          onClick={ask}
          style={{ left: Math.min(Math.max(pick.x, 64), window.innerWidth - 64), top: Math.max(pick.y - 44, 8) }}
          className="fixed z-float inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink px-3.5 font-learn text-sm font-extrabold text-white shadow-lg animate-fade-in motion-reduce:animate-none"
        >
          <Sparkles aria-hidden className="size-4 text-pop" />{t("ask.button")}
        </button>
      ) : null}
    </div>
  );
}
