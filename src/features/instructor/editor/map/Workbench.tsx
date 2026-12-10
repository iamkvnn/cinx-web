import { ArrowRight, CircleCheck, Keyboard, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseCurriculumResponse, InstructorCourseRow } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Kbd } from "../ui/Kbd";
import { TYPE_ICON, type FlatLesson } from "../editor-model";
import { KIND_TINT } from "../ui/kind-tint";
import { RecentChanges } from "./RecentChanges";

interface WorkbenchProps {
  courseId: string;
  row: InstructorCourseRow;
  curriculum: CourseCurriculumResponse;
  lessons: FlatLesson[];
  missing: Set<string>;
  locked: boolean;
  onOpen: (lessonId: string) => void;
  onQueue: () => void;
  onChanges: () => void;
  onKeys: () => void;
}

const KEYS: [string, string][] = [["⌘K", "editor.bench.keys.palette"], ["N", "editor.bench.keys.add"], ["J", "editor.bench.keys.next"], ["F", "editor.bench.keys.focus"]];

/**
 * The editor's centre when no lesson is open: the instructor's workbench. Pick up the lesson last worked on, see what
 * still blocks the review, what the update changes, and the keys that make the editor fast. The cards rise in turn.
 */
export function Workbench({ courseId, row, curriculum, lessons, missing, locked, onOpen, onQueue, onChanges, onKeys }: WorkbenchProps) {
  const { t } = useTranslation("studio");
  const stamps = new Map((curriculum.sections ?? []).flatMap((s) => (s.lessons ?? []).map((l) => [l.id ?? "", l.updatedAt ?? ""] as const)));
  const last = [...lessons].sort((a, b) => (stamps.get(b.id) ?? "").localeCompare(stamps.get(a.id) ?? ""))[0];
  const gaps = lessons.filter((l) => missing.has(l.id));
  const rise = (i: number) => ({ animationDelay: `${i * 60}ms` });
  const card = "animate-pop-in rounded-md bg-surface p-5 shadow-xs ring-1 ring-line motion-reduce:animate-none";

  return (
    <div className="grid grid-cols-2 items-start gap-4 max-lg:grid-cols-1">
      {last ? (
        <section style={rise(0)} className={cn(card, "col-span-2 bg-linear-to-br from-brand-subtle via-surface to-surface max-lg:col-span-1")}>
          <small className="text-xs font-semibold uppercase tracking-wide text-brand">{t("editor.bench.resume")}</small>
          <div className="mt-3 flex items-center gap-4 max-sm:flex-col max-sm:items-start">
            {(() => {
              const Icon = TYPE_ICON[last.type];
              return <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-md [&_svg]:size-6", KIND_TINT[last.type])}><Icon /></span>;
            })()}
            <div className="min-w-0 flex-1">
              <h2 className="m-0 text-lg font-bold leading-snug">{last.title}</h2>
              <p className="m-0 mt-1 text-sm text-fg-muted">{t(`editor.type.${last.type}`)} · {last.sectionTitle} · {t("editor.map.minutes", { n: last.duration })}</p>
            </div>
            <button type="button" onClick={() => onOpen(last.id)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white shadow-sm transition-colors duration-fast hover:bg-ink-depth max-sm:w-full max-sm:justify-center [&_svg]:size-4">
              {t("editor.bench.open")}
              <ArrowRight aria-hidden />
            </button>
          </div>
        </section>
      ) : null}

      <section style={rise(1)} className={card}>
        <div className="mb-3 flex items-center gap-2">
          {gaps.length ? <Sparkles aria-hidden className="size-4 text-warn-strong" /> : <CircleCheck aria-hidden className="size-4 text-ok-strong" />}
          <h3 className="m-0 text-sm font-bold">{gaps.length ? t("editor.rail.emptyLessons", { count: gaps.length }) : t("editor.rail.allLessons")}</h3>
          {gaps.length && !locked ? <button type="button" onClick={onQueue} className="ml-auto inline-flex h-8 shrink-0 items-center rounded-sm px-2 text-sm font-semibold text-brand hover:bg-brand-subtle">{t("editor.rail.queue")}</button> : null}
        </div>
        {gaps.length ? (
          <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0">
            {gaps.slice(0, 4).map((l) => {
              const Icon = TYPE_ICON[l.type];
              return (
                <li key={l.id} className="min-w-0">
                  <button type="button" onClick={() => onOpen(l.id)} className="group flex min-h-11 w-full items-center gap-2.5 rounded-md bg-warn-subtle/60 px-2.5 text-left text-sm transition-colors duration-fast hover:bg-warn-subtle">
                    <Icon aria-hidden className="size-4 shrink-0 text-warn-strong" />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate font-semibold">{l.title}</b>
                      <span className="block truncate text-xs text-fg-muted">{l.sectionTitle} · {t(`editor.rail.v2.missing.${l.type}`)}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-4 shrink-0 text-fg-subtle transition-colors duration-fast group-hover:text-warn-strong" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-fg-muted">{t("editor.bench.allDone")}</p>
        )}
      </section>

      <section style={rise(2)} className={card}>
        <div className="mb-3 flex items-center gap-2">
          <Keyboard aria-hidden className="size-4 text-fg-subtle" />
          <h3 className="m-0 text-sm font-bold">{t("editor.bench.keysTitle")}</h3>
          <button type="button" onClick={onKeys} className="ml-auto inline-flex h-8 shrink-0 items-center rounded-sm px-2 text-sm font-semibold text-brand hover:bg-brand-subtle">{t("editor.bench.allKeys")}</button>
        </div>
        <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">
          {KEYS.map(([key, label]) => (
            <li key={key} className="flex items-center gap-3 text-sm text-fg-muted">
              <Kbd>{key}</Kbd>
              {t(label)}
            </li>
          ))}
        </ul>
      </section>

      {row.lifecycle === "LIVE" ? (
        <div style={rise(3)} className="col-span-2 animate-pop-in motion-reduce:animate-none max-lg:col-span-1">
          <RecentChanges courseId={courseId} onAll={onChanges} />
        </div>
      ) : null}
    </div>
  );
}
