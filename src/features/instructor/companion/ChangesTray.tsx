import { useState } from "react";
import { ChevronDown, Clapperboard, Pencil, Sparkles, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TurnView } from "@/features/assistant";
import { cn } from "@/shared/lib/utils";
import { IconButton } from "../editor/ui/Tip";
import { useAiBuilds } from "../lesson-ai/queries";
import { useRestoreDraft } from "./restore";
import { hhmm } from "./time";
import { cards } from "./use-signals";

/** What CozX changed in this course, newest first: the list Claude Code keeps of edited files. */
export function ChangesTray({ turns, lessonId, courseId }: { turns: TurnView[]; lessonId: string | undefined; courseId: string }) {
  const { t, i18n } = useTranslation("studio");
  const [open, setOpen] = useState(false);
  const restore = useRestoreDraft();
  const builds = useAiBuilds(courseId, lessonId ?? "", Boolean(lessonId));
  const attached = builds.data?.builds.find((b) => b.status === "ATTACHED");
  const rows = [
    attached ? { key: `b-${attached.id}`, icon: Clapperboard, text: t("companion.changes.attached"), when: hhmm(attached.finishedAt ?? attached.createdAt, i18n.language), undo: undefined } : null,
    ...cards(turns).map(({ turn, card }) => {
      if (card.kind === "draft_change") return { key: `c-${card.data.draftId}-${card.data.version}`, icon: Pencil, text: card.data.summary, when: hhmm(turn.createdAt, i18n.language), undo: () => void restore(card.data.draftId, card.data.version - 1) };
      if (card.kind === "artifact" && card.data.status === "OPEN") return { key: `a-${card.data.draftId}`, icon: Sparkles, text: t("companion.changes.drafted", { count: card.data.sceneCount }), when: hhmm(turn.createdAt, i18n.language), undo: undefined };
      return null;
    }).reverse(),
  ].filter((r): r is NonNullable<typeof r> => r !== null);
  if (rows.length === 0) return null;
  return (
    <div className="mb-2 overflow-hidden rounded-xl bg-canvas ring-1 ring-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 w-full items-center gap-2 px-3 text-left text-xs font-bold text-fg hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40">
        <span aria-hidden className="grid size-5 place-items-center rounded-md bg-ok-subtle text-ok-strong [&_svg]:size-3"><Pencil /></span>
        <span className="min-w-0 flex-1">{t("companion.changes.title", { count: rows.length })}</span>
        <span className="font-semibold text-fg-subtle">{t("companion.changes.lesson")}</span>
        <ChevronDown aria-hidden className={cn("size-3.5 text-fg-subtle transition-transform duration-fast", open && "rotate-180")} />
      </button>
      {open ? (
        <ul className="m-0 flex list-none flex-col p-0 pb-1">
          {rows.map((row) => (
            <li key={row.key} className="flex min-h-9 items-center gap-2.5 px-3 text-xs">
              <row.icon aria-hidden className="size-3.5 shrink-0 text-fg-subtle" />
              <span className="min-w-0 flex-1 truncate text-fg">{row.text}</span>
              <span className="shrink-0 tabular-nums text-fg-subtle">{row.when}</span>
              {row.undo ? <IconButton label={t("companion.changes.undo")} icon={Undo2} onClick={row.undo} className="size-7 [&_svg]:size-3.5" /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
