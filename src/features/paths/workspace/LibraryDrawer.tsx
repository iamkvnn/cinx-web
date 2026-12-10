import { useEffect, useState, type DragEvent } from "react";
import { BookOpen, ChevronLeft, ChevronDown, CirclePlay, Layers, Plus, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMyCourses } from "@/features/my-learning/lib/my-learning-data";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { cn } from "@/shared/lib/utils";
import type { FeaturedPath } from "@/shared/types/featured";
import { useFeaturedPaths } from "../lib/paths-data";
import { LESSON_MIME } from "./DraftCanvas";
import { useCurricula } from "./workspace-data";
import "../components/paths.css";
import { LESSON_KIND_ICON } from "@/shared/lib/lesson-kinds";

export type LibraryTab = "templates" | "mine" | "search";

interface LibraryDrawerProps {
  open: boolean;
  tab: LibraryTab;
  locked: boolean;
  inDraft: Set<string>;
  onClose: () => void;
  onTab: (tab: LibraryTab) => void;
  onAddCourse: (courseId: string) => void;
  onAddLessons: (courseId: string, lessonIds: string[]) => void;
  onUseTemplate: (path: FeaturedPath) => void;
}


/** The library the rail opens over the canvas: templates, the learner's courses, and a lesson search. */
export function LibraryDrawer({ open, tab, locked, inDraft, onClose, onTab, onAddCourse, onAddLessons, onUseTemplate }: LibraryDrawerProps) {
  const { t } = useTranslation("paths");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const featured = useFeaturedPaths();
  const mine = useMyCourses();
  const search = useQuery({
    queryKey: ["courses", "library-search", debounced],
    queryFn: async ({ signal }) => (await CourseApi.getAllCourses({ query: debounced, size: 12 }, { signal })).data ?? [],
    enabled: open && tab === "search" && debounced.length > 1,
  });
  const curricula = useCurricula(expanded ? [expanded] : []);

  const courses =
    tab === "mine"
      ? (mine.data ?? []).map((c) => ({ id: c.courseId, title: c.title, cover: c.thumbnailUrl, meta: t("ws.library.ownedMeta", { count: c.totalItems }) }))
      : (search.data ?? []).filter((c) => c.id).map((c) => ({ id: c.id!, title: c.title ?? "", cover: c.images?.[0]?.imageUrl ?? null, meta: "" }));

  const dragLesson = (event: DragEvent, courseId: string, lessonId: string) => {
    if (locked) return event.preventDefault();
    event.dataTransfer.setData(LESSON_MIME, JSON.stringify({ courseId, lessonId, fromDraft: false }));
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <aside aria-label={t(`ws.library.${tab}`)} aria-hidden={!open} className={cn("pws-drawer absolute bottom-0 left-16 top-0 z-[5] flex w-[340px] flex-col gap-3 overflow-auto bg-surface p-4 shadow-[1px_0_0_var(--color-line),16px_0_40px_rgba(20,19,43,.12)]", open && "is-open")}>
      <h3 className="flex items-center gap-2 text-[15px] font-extrabold [&>svg]:size-4 [&>svg]:text-brand">
        {tab === "templates" ? <Layers /> : tab === "mine" ? <BookOpen /> : <Search />}
        {t(`ws.library.${tab}`)}
        <span className="flex-1" />
        <button type="button" onClick={onClose} aria-label={t("ws.library.close")} className="grid size-8 place-items-center rounded-[10px] text-fg-muted hover:bg-soft [&_svg]:size-4"><ChevronLeft /></button>
      </h3>
      <div role="tablist" className="flex gap-[3px] rounded-xl bg-soft p-[3px]">
        {(["templates", "mine", "search"] as const).map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => onTab(name)} className={cn("h-[30px] flex-1 rounded-[9px] text-[11.5px] font-extrabold text-fg-muted", tab === name && "bg-surface text-fg shadow-[0_1px_3px_rgba(20,19,43,.1)]")}>
            {t(`ws.library.${name}`)}
          </button>
        ))}
      </div>

      {tab === "templates" ? (
        featured.isError ? <p className="text-[12.5px] font-semibold text-fg-muted">{t("ws.library.failed")}</p> : (
          <div className="flex flex-col gap-2.5">
            {(featured.data ?? []).map((path) => (
              <div key={path.id} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-2.5 rounded-[14px] p-2.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
                {path.courses[0]?.thumbnailUrl ? <img src={path.courses[0].thumbnailUrl} alt="" className="aspect-video w-16 rounded-lg object-cover" /> : <span className="aspect-video w-16 rounded-lg bg-soft" />}
                <span className="min-w-0">
                  <b className="block truncate text-[13.5px] font-extrabold">{path.name}</b>
                  <small className="text-[11.5px] font-semibold text-fg-subtle">{t("empty.templateMeta", { courses: path.courses.length, months: path.estimatedMonths, hours: path.hoursPerWeek })}</small>
                </span>
                <button type="button" disabled={locked} onClick={() => onUseTemplate(path)} className="col-span-2 inline-flex h-8 items-center justify-center gap-1 rounded-[10px] bg-brand-subtle text-xs font-extrabold text-brand disabled:opacity-50 [&_svg]:size-3.5"><Plus />{t("ws.library.use")}</button>
              </div>
            ))}
          </div>
        )
      ) : (
        <>
          {tab === "search" ? (
            <label className="flex h-10 items-center gap-2 rounded-xl bg-soft px-3 text-[13px] [&_svg]:size-4 [&_svg]:text-fg-subtle">
              <Search />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("ws.library.searchPlaceholder")} className="w-full border-0 bg-transparent p-0 text-[13px] font-medium focus:ring-0" />
            </label>
          ) : null}
          <small className="text-[10.5px] font-extrabold tracking-[.08em] text-fg-subtle">{t("ws.library.dragHint")}</small>
          {(tab === "mine" ? mine.isError : search.isError) ? <p className="text-[12.5px] font-semibold text-fg-muted">{t("ws.library.failed")}</p> : null}
          {tab === "search" && debounced.length > 1 && search.isSuccess && !courses.length ? <p className="text-[12.5px] font-semibold text-fg-muted">{t("ws.library.empty")}</p> : null}
          {courses.map((course) => {
            const lessons = expanded === course.id ? curricula.get(course.id) : undefined;
            return (
              <div key={course.id} className="rounded-[14px] shadow-[inset_0_0_0_1px_var(--color-line)]">
                <button type="button" onClick={() => setExpanded((v) => (v === course.id ? null : course.id))} aria-expanded={expanded === course.id} className="grid w-full grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-2.5 p-2.5 text-left">
                  {course.cover ? <img src={course.cover} alt="" className="aspect-video w-14 rounded-lg object-cover" /> : <span className="aspect-video w-14 rounded-lg bg-soft" />}
                  <span className="min-w-0"><b className="block truncate text-[13px] font-extrabold">{course.title}</b>{course.meta ? <small className="text-[11.5px] font-semibold text-fg-subtle">{course.meta}</small> : null}</span>
                  <ChevronDown className={cn("size-4 text-fg-subtle transition-transform", expanded === course.id && "rotate-180")} />
                </button>
                {expanded === course.id ? (
                  <div className="flex flex-col px-2.5 pb-2.5">
                    <button type="button" disabled={locked} onClick={() => onAddCourse(course.id)} className="mb-1 inline-flex h-8 items-center justify-center gap-1 rounded-[10px] bg-brand-subtle text-xs font-extrabold text-brand disabled:opacity-50 [&_svg]:size-3.5"><Plus />{t("ws.library.addCourse")}</button>
                    {(lessons ?? []).map((lesson) => {
                      const Icon = LESSON_KIND_ICON[lesson.type ?? "VIDEO"] ?? CirclePlay;
                      const already = inDraft.has(lesson.lessonId);
                      return (
                        <div key={lesson.lessonId} draggable={!locked && !already} onDragStart={(e) => dragLesson(e, course.id, lesson.lessonId)} className={cn("grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-1.5 py-1.5 text-[12.5px] font-semibold", !already && !locked && "cursor-grab hover:bg-soft", already && "text-fg-subtle")}>
                          <Icon className="size-4 text-fg-muted" />
                          <span className="truncate">{lesson.title}</span>
                          <button type="button" disabled={locked || already} title={already ? t("ws.library.added") : undefined} onClick={() => onAddLessons(course.id, [lesson.lessonId])} className="grid size-6 place-items-center rounded-md text-brand hover:bg-brand-subtle disabled:text-fg-subtle disabled:hover:bg-transparent [&_svg]:size-3.5"><Plus /></button>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      )}
    </aside>
  );
}
