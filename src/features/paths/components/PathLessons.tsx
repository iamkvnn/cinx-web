import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { Check, CirclePlay, Lock, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AgentBadge, agentMarkClass } from "@/features/assistant";
import { cn } from "@/shared/lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/shared/ui/Accordion";
import { Button } from "@/shared/ui/Button";
import { Progress } from "@/shared/ui/Progress";
import type { Phase, Stage, StageLesson } from "../lib/paths-data";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";

const FIRST_ROWS = 8;

type Row = StageLesson & { course: string; locked: boolean };

interface PathLessonsProps {
  /** Course runs: the lessons with their course, type, minutes and entitlement. */
  stages: Stage[];
  /** The path's named phases; without them the course runs are the groups. */
  phases: Phase[] | null;
  title: string;
  count: string;
  onPlay?: (lesson: StageLesson) => void;
  /** The lessons the agent just added or changed, shown for a few seconds. */
  mark?: { op: "created" | "updated"; keys: Set<string> } | null;
}

export interface PathLessonsHandle {
  /** Opens a phase and scrolls to it (a scene billboard was clicked). */
  focusStage: (index: number) => void;
}

/**
 * "Tất cả bài học" follows the path, as an accordion of its phases (the stops the road shows; course runs for a path
 * without phases): each with its progress, the current one open with the next lesson's action, a long one showing its first rows.
 */
export const PathLessons = forwardRef<PathLessonsHandle, PathLessonsProps>(function PathLessons({ stages, phases, title, count, onPlay, mark }, ref) {
  const { t } = useTranslation("paths");
  const [full, setFull] = useState<Set<number>>(new Set());
  const byId = new Map<string, Row>(stages.flatMap((s) => s.lessons.map((l) => [l.lessonId, { ...l, course: s.courseTitle, locked: !s.entitled }] as const)));
  const groups = phases
    ? phases.map((p) => ({ name: p.name, rows: p.lessons.map((l) => byId.get(l.lessonId)).filter((r): r is Row => Boolean(r)) }))
    : stages.map((s) => ({ name: s.courseTitle, rows: s.lessons.map((l) => byId.get(l.lessonId)!) }));
  const here = groups.flatMap((g) => g.rows).find((r) => !r.done && !r.locked);
  const current = Math.max(0, groups.findIndex((g) => here !== undefined && g.rows.includes(here)));
  const [openItems, setOpenItems] = useState<string[]>([`p${current}`]);
  const allIds = groups.map((_, i) => `p${i}`);
  const allOpen = allIds.length > 0 && allIds.every((id) => openItems.includes(id));
  const touched = (g: { rows: Row[] }) => Boolean(mark) && g.rows.some((r) => mark!.keys.has(r.lessonId));
  // a phase the agent just changed opens, so the change is in view
  useEffect(() => {
    if (!mark) return;
    const changed = groups.flatMap((g, i) => (touched(g) ? [`p${i}`] : []));
    if (changed.length) setOpenItems((items) => [...new Set([...items, ...changed])]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark]);

  useImperativeHandle(ref, () => ({
    focusStage(index) {
      setOpenItems((items) => (items.includes(`p${index}`) ? items : [...items, `p${index}`]));
      requestAnimationFrame(() => document.getElementById(`path-phase-${index}`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    },
  }));

  const lesson = (r: Row) => {
    const Icon = LESSON_KIND_ICON[r.type ?? "VIDEO"] ?? CirclePlay;
    const isHere = r === here;
    const marked = mark?.keys.has(r.lessonId) ?? false;
    return (
      <li key={r.lessonId} className={cn("grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-2", isHere && "bg-brand-subtle", agentMarkClass(marked))}>
        <span className={cn("grid size-7 place-items-center rounded-full [&_svg]:size-3.5", r.done ? "bg-pop text-on-pop" : isHere ? "bg-brand text-on-brand" : "bg-soft text-fg-subtle")}>
          {r.done ? <Check /> : r.locked ? <Lock /> : isHere ? <Play /> : <Icon />}
        </span>
        <span className="grid min-w-0">
          <span className={cn("truncate text-sm", isHere ? "font-bold text-brand" : r.done ? "text-fg-subtle" : "font-medium text-fg")}>{r.title}</span>
          <span className="flex min-w-0 items-center gap-1.5">
            {marked ? <AgentBadge op="created" /> : null}
            <span className="truncate text-xs font-medium text-fg-subtle">{r.course}</span>
          </span>
        </span>
        {isHere && onPlay ? (
          <Button size="sm" onClick={() => onPlay(r)}><Play />{t("timeline.play", { minutes: r.minutes })}</Button>
        ) : (
          <span className="text-xs font-semibold tabular-nums text-fg-subtle">{t("timeline.minutes", { minutes: r.minutes })}</span>
        )}
      </li>
    );
  };

  return (
    <section aria-label={title} className="min-w-0 rounded-xl bg-surface px-4 pb-2 pt-4 shadow-sm">
      <div className="flex items-baseline gap-2.5 px-2">
        <h2 className="m-0 flex items-baseline gap-2.5 text-lg font-extrabold">
          {title}<small className="text-xs font-bold text-fg-subtle">{count}</small>
        </h2>
        {groups.length > 1 ? (
          <button type="button" onClick={() => setOpenItems(allOpen ? [] : allIds)} className="ml-auto text-xs font-bold text-brand hover:underline">
            {allOpen ? t("timeline.closeAll") : t("timeline.openAll")}
          </button>
        ) : null}
      </div>
      <Accordion type="multiple" value={openItems} onValueChange={setOpenItems}>
        {groups.map((g, i) => {
          const done = g.rows.filter((r) => r.done).length;
          const all = done === g.rows.length && g.rows.length > 0;
          const shown = full.has(i) || g.rows.length <= FIRST_ROWS + 2 ? g.rows : g.rows.slice(0, FIRST_ROWS);
          return (
            <AccordionItem key={`p${i}`} value={`p${i}`} id={`path-phase-${i}`} className="scroll-mt-20">
              <AccordionTrigger className="min-h-16 px-2">
                <span className="flex min-w-0 flex-1 items-center gap-3">
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold", all ? "bg-pop text-on-pop" : i === current ? "bg-brand text-on-brand" : "bg-soft text-fg-muted")}>
                    {all ? <Check aria-hidden className="size-4" /> : i + 1}
                  </span>
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <b className={cn("min-w-0 truncate text-sm font-extrabold", all && "text-fg-muted")}>{g.name}</b>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-fg-subtle">{t("scene.lessons", { done, total: g.rows.length })}</span>
                      {touched(g) ? <AgentBadge op="updated" className="max-sm:hidden" /> : null}
                    </span>
                    <Progress value={done} max={g.rows.length || 1} size="sm" tone={all ? "ok" : "brand"} label={g.name} />
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-2">
                <ol className="m-0 grid list-none gap-0.5 p-0">{shown.map(lesson)}</ol>
                {shown.length < g.rows.length ? (
                  <Button variant="link" className="ml-3 mt-1 text-sm" onClick={() => setFull((prev) => new Set(prev).add(i))}>{t("timelineV3.showAll", { n: g.rows.length })}</Button>
                ) : null}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </section>
  );
});
