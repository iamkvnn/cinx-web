import { useTranslation } from "react-i18next";
import { FileCode, ListChecks, SquareTerminal, X } from "lucide-react";
import type { AssistantContextRef } from "@/shared/types";
import { Button } from "@/shared/ui/Button";
import { cn } from "@/shared/lib/utils";

const ICON = { terminal: SquareTerminal, file: FileCode, check: ListChecks } as const;

/**
 * A lab excerpt the learner attached ("Hỏi CozX về đoạn này"): the machine's own lines on the terminal's ink, so it reads
 * as output, with where it came from. In the composer it can be removed; over a sent question it cannot.
 */
export function ExcerptBlock({ excerpt, onRemove, className }: { excerpt: AssistantContextRef; onRemove?: () => void; className?: string }) {
  const { t } = useTranslation("assistant");
  const Icon = ICON[excerpt.source ?? "terminal"];
  const lines = (excerpt.text ?? "").split("\n");
  return (
    <figure className={cn("m-0 overflow-hidden rounded-lg bg-ink text-white ring-1 ring-white/10", className)}>
      <figcaption className="flex h-7 items-center gap-1.5 border-b border-white/10 pl-2.5 pr-1 text-xs font-semibold text-white/70">
        <Icon aria-hidden className="size-3.5 shrink-0 text-pop" />
        <span className="min-w-0 flex-1 truncate">{excerpt.label}</span>
        <span className="shrink-0 tabular-nums text-white/50">{t("excerpt.lines", { count: lines.length })}</span>
        {onRemove ? (
          <Button type="button" variant="ghost" size="iconSm" aria-label={t("excerpt.remove")} onClick={onRemove} className="size-6 shrink-0 text-white/60 hover:bg-white/10 hover:text-white"><X /></Button>
        ) : null}
      </figcaption>
      <pre className={cn("m-0 overflow-x-auto whitespace-pre-wrap break-all px-2.5 py-2 font-code text-xs leading-relaxed text-white/90", onRemove && "max-h-32 overflow-y-auto scrollbar-thin")}>{excerpt.text}</pre>
    </figure>
  );
}
