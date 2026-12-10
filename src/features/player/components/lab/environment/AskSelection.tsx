import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import type { TerminalSelection } from "@/shared/ui/Terminal";
import { Kbd } from "@/shared/ui/Kbd";

/**
 * "Hỏi CozX về đoạn này": a small pill just above where a selection starts, the way an editor offers "add to chat",
 * so it never covers the prompt below. It leaves the selection alone; ⌘I does the same from the keyboard.
 */
export function AskSelection({ selection, onAsk }: { selection: TerminalSelection | null; onAsk: () => void }) {
  const { t } = useTranslation("player");
  if (!selection) return null;
  const left = Math.max(8, Math.min(selection.at.x, selection.width - 236));
  // above the first selected row; below it when that row is the top one
  const top = selection.at.y > 44 ? selection.at.y - 38 : selection.at.y + 26;
  return (
    <button
      type="button"
      data-audit-overlay
      data-audit-skip
      onMouseDown={(e) => e.preventDefault()}
      onClick={onAsk}
      style={{ left, top }}
      className="absolute z-sticky inline-flex h-8 items-center gap-1.5 rounded-full bg-surface pl-2.5 pr-1.5 text-xs font-bold text-fg shadow-lg ring-1 ring-ai/40 outline-none transition-colors duration-fast hover:bg-ai-subtle focus-visible:ring-2 focus-visible:ring-ai animate-fade-in"
    >
      <Sparkles aria-hidden className="size-3.5 text-ai" />
      {t("lab.tutor.askSelection", { count: selection.lines })}
      <Kbd className="ml-0.5">⌘I</Kbd>
    </button>
  );
}
