import { useState, type DragEvent } from "react";
import { CircleCheck, CirclePlay, GripVertical, MessageSquare, Plus, ShoppingCart, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { DraftStage } from "./workspace-data";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";

export const LESSON_MIME = "application/x-cinx-lesson";

interface DraftCanvasProps {
  stages: DraftStage[];
  view: "canvas" | "list";
  locked: boolean;
  covers: Map<string, { cover: string | null }>;
  owned: Set<string>;
  prices: Map<string, string>;
  /** lessons the assistant just added: they glow and carry "AI vừa thêm" */
  recentAi: Set<string>;
  /** where the AI cursor sits while it runs */
  aiFocus: string | null;
  onRemove: (lessonId: string) => void;
  /** a lesson dragged within the draft or from the library, dropped before the item at `index` (or at the end) */
  onDropAt: (index: number, payload: { courseId: string; lessonId: string; fromDraft: boolean }, phase: string | null) => void;
  onAddFromCourse: (courseId: string) => void;
  onAsk: (lessonTitle: string) => void;
}


/** The draft's stages as cards (Canvas) or rows (Danh sách); drag to reorder, drop library lessons in. */
export function DraftCanvas({ stages, view, locked, covers, owned, prices, recentAi, aiFocus, onRemove, onDropAt, onAddFromCourse, onAsk }: DraftCanvasProps) {
  const { t } = useTranslation("paths");
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const dragStart = (event: DragEvent, courseId: string, lessonId: string) => {
    if (locked) return event.preventDefault();
    event.dataTransfer.setData(LESSON_MIME, JSON.stringify({ courseId, lessonId, fromDraft: true }));
    event.dataTransfer.effectAllowed = "move";
  };
  // a row's lower half drops after it, so the last row of a list can be dropped below
  const at = (event: DragEvent, index: number) => {
    const box = event.currentTarget.getBoundingClientRect();
    return index + (event.clientY > box.top + box.height / 2 ? 1 : 0);
  };
  const over = (event: DragEvent, index: number) => {
    if (locked || !event.dataTransfer.types.includes(LESSON_MIME)) return;
    event.preventDefault();
    setDropIndex(index);
  };
  const drop = (event: DragEvent, index: number) => {
    event.preventDefault();
    setDropIndex(null);
    const raw = event.dataTransfer.getData(LESSON_MIME);
    if (!raw || locked) return;
    try {
      onDropAt(index, JSON.parse(raw), null);
    } catch {
      // not a lesson
    }
  };
  const total = stages.reduce((n, s) => n + s.items.length, 0);

  const lessonRow = (stage: DraftStage, item: DraftStage["items"][number], position: number, compact: boolean) => {
    const Icon = LESSON_KIND_ICON[item.type ?? "VIDEO"] ?? CirclePlay;
    const fresh = recentAi.has(item.lessonId);
    return (
      <div
        key={item.lessonId}
        draggable={!locked}
        onDragStart={(e) => dragStart(e, stage.courseId, item.lessonId)}
        onDragOver={(e) => over(e, at(e, position))}
        onDragLeave={() => setDropIndex(null)}
        onDrop={(e) => drop(e, at(e, position))}
        className={cn(
          "group/row relative grid items-center gap-2.5 text-[13px] font-semibold leading-snug [&+&]:shadow-[inset_0_1px_0_var(--color-line)]",
          compact ? "grid-cols-[14px_16px_minmax(0,1fr)_auto] px-3 py-2" : "grid-cols-[18px_28px_minmax(0,1fr)_auto_auto] px-3 py-2.5",
          fresh && "bg-[linear-gradient(90deg,color-mix(in_srgb,var(--color-brand)_9%,transparent),transparent_70%)] motion-safe:animate-[pws-glow_1.6s_ease-out]",
          dropIndex === position && "shadow-[inset_0_2px_0_var(--color-brand)]",
          !locked && "cursor-grab",
        )}
      >
        <span className="text-fg-subtle [&_svg]:size-[15px]"><GripVertical /></span>
        {compact ? <Icon className="size-4 text-fg-muted" /> : <span className="grid size-7 place-items-center rounded-[9px] bg-soft text-fg-muted [&_svg]:size-3.5"><Icon /></span>}
        <span className="min-w-0">
          <span className="block truncate">{item.lessonTitle}</span>
          {fresh && !compact ? <span className="mt-1 inline-flex h-[22px] items-center gap-1 rounded-full bg-brand-subtle px-2 text-[10.5px] font-extrabold text-brand [&_svg]:size-[11px]"><Sparkles />{t("ws.aiJustAdded")}</span> : null}
        </span>
        <small className="text-xs font-bold text-fg-subtle">{item.minutes}′</small>
        {!compact ? (
          <span className="flex gap-1 opacity-55 group-hover/row:opacity-100 group-focus-within/row:opacity-100">
            <button type="button" aria-label={t("ws.askAi")} onClick={() => onAsk(item.lessonTitle)} className="grid size-7 place-items-center rounded-lg text-fg-muted hover:bg-soft [&_svg]:size-3.5"><MessageSquare /></button>
            <button type="button" aria-label={t("ws.removeLesson")} disabled={locked} onClick={() => onRemove(item.lessonId)} className="grid size-7 place-items-center rounded-lg text-fg-muted hover:bg-soft disabled:opacity-40 [&_svg]:size-3.5"><X /></button>
          </span>
        ) : null}
        {aiFocus === item.lessonId ? <AiCursor label={item.lessonTitle} /> : null}
      </div>
    );
  };

  const access = (stage: DraftStage) =>
    owned.has(stage.courseId) ? (
      <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#dcfce7] px-2.5 text-[11px] font-extrabold text-[#15803d] [&_svg]:size-3"><CircleCheck />{t("ws.owned")}</span>
    ) : (
      <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 text-[11px] font-extrabold text-[#b45309] [&_svg]:size-3"><ShoppingCart />{prices.get(stage.courseId) ?? t("ws.buy")}</span>
    );

  if (view === "list") {
    return (
      <div className="flex flex-col gap-3" aria-disabled={locked || undefined}>
        {stages.map((stage, i) => (
          <section key={`${stage.courseId}-${i}`} className="overflow-hidden rounded-[18px] shadow-[inset_0_0_0_1px_var(--color-line)]">
            <div className="grid grid-cols-[auto_60px_minmax(0,1fr)_auto] items-center gap-3 bg-canvas px-3 py-2.5">
              <span className="grid size-[26px] place-items-center rounded-full bg-ink text-xs font-extrabold text-white">{i + 1}</span>
              {covers.get(stage.courseId)?.cover ? <img src={covers.get(stage.courseId)!.cover!} alt="" className="aspect-video w-[60px] rounded-lg object-cover" /> : <span className="aspect-video w-[60px] rounded-lg bg-soft" />}
              <span className="min-w-0"><b className="block truncate text-sm font-extrabold">{stage.courseTitle}</b><small className="text-[11.5px] font-semibold text-fg-subtle">{t("ws.stageMeta", { lessons: stage.items.length, minutes: stage.items.reduce((m, x) => m + x.minutes, 0) })}</small></span>
              {access(stage)}
            </div>
            {stage.items.map((item, j) => lessonRow(stage, item, stage.start + j, false))}
            <button type="button" disabled={locked} onClick={() => onAddFromCourse(stage.courseId)} className="flex w-full items-center gap-2 px-3 py-2.5 text-[12.5px] font-bold text-brand shadow-[inset_0_1px_0_var(--color-line)] disabled:opacity-50 [&_svg]:size-3.5"><Plus />{t("ws.addLesson")}</button>
          </section>
        ))}
        <EndDrop active={dropIndex === total} onOver={(e) => over(e, total)} onDrop={(e) => drop(e, total)} onLeave={() => setDropIndex(null)} />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(228px,1fr))] gap-3.5" aria-disabled={locked || undefined}>
      {stages.map((stage, i) => (
        <article key={`${stage.courseId}-${i}`} className={cn("relative flex flex-col overflow-visible rounded-[20px] bg-surface shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]", stage.items.some((x) => recentAi.has(x.lessonId)) && "shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--color-brand)_45%,transparent),0_0_0_4px_color-mix(in_srgb,var(--color-brand)_8%,transparent)]")}>
          <div className="relative aspect-[16/8] overflow-hidden rounded-t-[20px] bg-soft">
            {covers.get(stage.courseId)?.cover ? <img src={covers.get(stage.courseId)!.cover!} alt="" className="size-full object-cover" /> : null}
            <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgba(8,7,26,.8))]" />
            <span className="absolute left-2.5 top-2.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-ink">{t("ws.stage", { n: i + 1 })}</span>
            <span className="absolute right-2.5 top-2.5">{access(stage)}</span>
            <b className="absolute inset-x-3 bottom-2.5 truncate text-sm font-extrabold text-white">{stage.courseTitle}</b>
          </div>
          <div className="flex-1">{stage.items.map((item, j) => lessonRow(stage, item, stage.start + j, true))}</div>
          <div className="flex items-center justify-between px-3 py-2.5 text-xs font-bold text-fg-subtle shadow-[inset_0_1px_0_var(--color-line)]">
            <span>{t("ws.stageMeta", { lessons: stage.items.length, minutes: stage.items.reduce((m, x) => m + x.minutes, 0) })}</span>
            {stage.items.some((x) => recentAi.has(x.lessonId)) ? (
              <span className="inline-flex h-[22px] items-center gap-1 rounded-full bg-brand-subtle px-2 text-[10.5px] font-extrabold text-brand [&_svg]:size-[11px]"><Sparkles />{t("ws.aiAdded")}</span>
            ) : (
              <button type="button" disabled={locked} onClick={() => onAddFromCourse(stage.courseId)} className="font-extrabold text-brand disabled:opacity-50">{t("ws.addLesson")}</button>
            )}
          </div>
        </article>
      ))}
      <EndDrop active={dropIndex === total} onOver={(e) => over(e, total)} onDrop={(e) => drop(e, total)} onLeave={() => setDropIndex(null)} tall />
    </div>
  );
}

function EndDrop({ active, onOver, onDrop, onLeave, tall }: { active: boolean; onOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void; onLeave: () => void; tall?: boolean }) {
  const { t } = useTranslation("paths");
  return (
    <div
      onDragOver={onOver}
      onDrop={onDrop}
      onDragLeave={onLeave}
      className={cn("grid place-items-center gap-1 rounded-[20px] border-2 border-dashed border-line-strong p-5 text-center text-[12.5px] font-semibold text-fg-muted", tall && "min-h-[220px]", active && "border-brand bg-brand-subtle text-brand")}
    >
      <span className="grid size-10 place-items-center rounded-[13px] bg-brand-subtle text-brand [&_svg]:size-[18px]"><Plus /></span>
      <b className="text-sm font-extrabold text-fg">{t("ws.newStage")}</b>
      {t("ws.newStageText")}
    </div>
  );
}

/** The assistant's cursor at the lesson it is working on. */
function AiCursor({ label }: { label: string }) {
  return (
    <span className="pointer-events-none absolute right-3 top-1/2 z-10 flex -translate-y-1/2 items-center gap-1 motion-safe:animate-[pws-cursor_1.2s_ease-in-out_infinite_alternate]" aria-hidden>
      <svg viewBox="0 0 24 24" className="size-5 drop-shadow"><path d="M4 3l16 7-7 2-2 7z" fill="#4338ca" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
      <span className="max-w-[180px] truncate rounded-full bg-brand px-2 py-1 text-[11px] font-extrabold text-on-brand">AI · {label}</span>
    </span>
  );
}
