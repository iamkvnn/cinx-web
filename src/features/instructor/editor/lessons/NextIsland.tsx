import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { TYPE_ICON, type FlatLesson } from "../editor-model";
import { Kbd } from "../ui/Kbd";
import { KIND_TINT } from "../ui/kind-tint";
import type { QueueState } from "./LessonEditor";

interface NextIslandProps {
  queue: QueueState | null;
  next: FlatLesson | undefined;
  onOpen: (lessonId: string) => void;
  onSaveNext: () => void;
}

/**
 * Where to go after this lesson: a floating glass island at the foot of the centre instead of a
 * full-width bar. It names the next lesson with its kind, and holds the one move, "Sang bài" (J), or in the queue
 * "Bỏ qua" and "Lưu & tiếp" (⌘↵). It re-enters with each lesson.
 */
export function NextIsland({ queue, next, onOpen, onSaveNext }: NextIslandProps) {
  const { t } = useTranslation("studio");
  const target = queue ? queue.next : next;
  const Icon = target ? TYPE_ICON[target.type] : null;
  return (
    <div className="pointer-events-none sticky bottom-4 z-sticky mt-auto flex justify-center pt-6 max-ed:hidden">
      <div key={target?.id ?? "end"} data-ed-island className={cn("pointer-events-auto flex min-w-0 max-w-xl items-center gap-3 rounded-full py-1.5 pr-1.5 animate-pop-in motion-reduce:animate-none", Icon && target ? "pl-1.5" : "pl-5")}>
        {Icon && target ? (
          <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full [&_svg]:size-4", KIND_TINT[target.type])}><Icon /></span>
        ) : null}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-xs text-fg-subtle">
            {queue ? t("editor.queue.title", { i: queue.index || "–", n: queue.total }) : t("editor.island.next")}
          </span>
          <b className="block truncate text-sm font-semibold text-fg">{target ? target.title : t("editor.queue.last")}</b>
        </span>
        {queue ? (
          <>
            <button type="button" disabled={!queue.next} onClick={() => queue.next && onOpen(queue.next.id)} className={btn("plain", "sm", "rounded-full")}>{t("editor.queue.skip")}</button>
            <button type="button" onClick={onSaveNext} className={btn("primary", "sm", "h-9 rounded-full pl-3.5 pr-2")}>
              {queue.next ? t("editor.queue.saveNext") : t("editor.queue.saveDone")}
              <Kbd className="border-0 bg-white/15 text-white shadow-none">⌘↵</Kbd>
            </button>
          </>
        ) : next ? (
          <button type="button" onClick={() => onOpen(next.id)} className={btn("primary", "sm", "group h-9 rounded-full pl-3.5 pr-2")}>
            {t("editor.island.go")}
            <ArrowRight aria-hidden className="transition-transform duration-fast group-hover:translate-x-0.5" />
            <Kbd className="border-0 bg-white/15 text-white shadow-none">J</Kbd>
          </button>
        ) : null}
      </div>
    </div>
  );
}
