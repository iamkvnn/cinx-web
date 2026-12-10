import { useTranslation } from "react-i18next";
import { FolderTree, History, Lightbulb, ScrollText, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export type RailTab = "files" | "statement" | "hints" | "history";

interface RailProps {
  active: RailTab;
  open: boolean;
  onPick: (tab: RailTab) => void;
  counts: { files: number; hints: number; history: number };
}

/** The slim activity rail: one button per side panel, with counts; picking the open one folds the panel. */
export function Rail({ active, open, onPick, counts }: RailProps) {
  const { t } = useTranslation("player");
  const items: { id: RailTab; icon: LucideIcon; label: string; count?: number }[] = [
    { id: "statement", icon: ScrollText, label: t("lab.project.rail.statement") },
    { id: "files", icon: FolderTree, label: t("lab.project.rail.files"), count: counts.files },
    { id: "hints", icon: Lightbulb, label: t("lab.project.rail.hints"), count: counts.hints },
    { id: "history", icon: History, label: t("lab.project.rail.history"), count: counts.history },
  ];
  return (
    <nav aria-label={t("lab.project.rail.label")} className="flex w-16 shrink-0 flex-col items-stretch gap-1 rounded-lg bg-surface px-1.5 py-2 shadow-sm">
      {items.map((it) => {
        const on = open && active === it.id;
        return (
          <button
            key={it.id}
            type="button"
            aria-pressed={on}
            aria-label={it.count !== undefined ? `${it.label}, ${it.count}` : it.label}
            onClick={() => onPick(it.id)}
            className={cn(
              "relative flex h-14 flex-col items-center justify-center gap-1 rounded-md text-xs font-semibold outline-none transition-colors duration-fast ease-standard focus-visible:ring-2 focus-visible:ring-brand/40",
              on ? "bg-brand-subtle text-brand" : "text-fg-muted hover:bg-soft hover:text-fg",
            )}
          >
            {on ? <span aria-hidden className="absolute -left-1.5 top-3 h-8 w-1 rounded-r-full bg-brand" /> : null}
            <it.icon aria-hidden className="size-5" />
            <span className="max-w-full truncate px-0.5">{it.label}</span>
            {it.count ? <span aria-hidden className={cn("absolute right-0 top-0.5 min-w-4 rounded-full px-1 text-center text-xs font-bold tabular-nums leading-4", on ? "bg-brand text-on-brand" : "bg-soft text-fg-muted")}>{it.count}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}
