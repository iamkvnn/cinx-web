import type { KeyboardEvent, Ref } from "react";
import { Link } from "react-router";
import { ArrowRight, BookOpen, ChevronDown, CircleCheck, CloudOff, RefreshCw, Search, TriangleAlert, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxCourse, InboxGroup, InboxResponse, InboxSources } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { CHIP_CODES, URGENCY_DOT, URGENCY_ORDER, type KindCode } from "../lib/kinds";
import { btn, chip } from "../ui/classes";
import { Kbd } from "../ui/StudioBits";
import { QueueCard } from "./QueueCard";

interface InboxQueueProps {
  inbox: InboxResponse | null | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  /** "all" or a courseId */
  course: string;
  kind: KindCode | null;
  /** the search box text */
  query: string;
  /** the visible groups, already filtered and in queue order */
  groups: InboxGroup[];
  selectedKey: string | null;
  now: number;
  hrefFor: (key: string) => string;
  onOpen: (key: string) => void;
  onKind: (kind: KindCode | null) => void;
  onQuery: (text: string) => void;
  onCourse: (course: string) => void;
  searchRef?: Ref<HTMLInputElement>;
  /**
   * The course is fixed (a course's Việc page): the queue never offers other courses, a search stays inside the
   * course, and the header reads "Việc của khoá · n · ~m phút". Kinds and search work as in Hộp việc.
   */
  lockedCourse?: boolean;
}

const PER_COURSE = 2;

/**
 * The left zone of Hộp việc (sg-studio .q2): search ("/"), kind chips, urgency headers, the cards and the
 * "Đã xong hôm nay" fold. Under "Tất cả" the cards sit under their course, two each; a search spans every course.
 * ↑/↓ move between cards, ↵ opens one.
 */
export function InboxQueue(props: InboxQueueProps) {
  const { inbox, loading, error, onRetry, course, kind, query, groups, selectedKey, now, hrefFor, onOpen, onKind, onQuery, onCourse, searchRef, lockedCourse = false } = props;
  const { t } = useTranslation("studio");
  const searching = query.trim().length > 0;
  const scope = lockedCourse ? "course" : searching ? "find" : course === "all" ? "all" : "course";
  const courseInfo = inbox?.courses.find((c) => c.courseId === course);
  const failed = inbox ? (Object.keys(inbox.sources) as (keyof InboxSources)[]).filter((s) => inbox.sources[s] === "FAILED") : [];
  const minutes = groups.reduce((sum, g) => sum + g.estimateMinutes, 0);
  const courseCount = new Set(groups.map((g) => g.courseId)).size;

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const cards = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-queue-card]")];
    if (!cards.length) return;
    const at = cards.indexOf(document.activeElement as HTMLElement);
    if (at === -1 && (event.target as HTMLElement).tagName === "TEXTAREA") return;
    event.preventDefault();
    const next = at === -1 ? (event.key === "ArrowDown" ? 0 : cards.length - 1) : Math.min(cards.length - 1, Math.max(0, at + (event.key === "ArrowDown" ? 1 : -1)));
    cards[next]?.focus();
  }

  const card = (g: InboxGroup, suggested = false) => (
    <QueueCard key={g.key} group={g} selected={g.key === selectedKey} suggested={suggested} href={hrefFor(g.key)} now={now} showCourse={scope === "find"} onOpen={onOpen} />
  );

  const header = (label: string, meta?: string) => (
    <div className="flex items-baseline justify-between px-1.5 pb-2.5 pt-1">
      <h2 className="m-0 text-sm font-extrabold">{label}</h2>
      {meta ? <small className="text-xs font-bold text-fg-subtle">{meta}</small> : null}
    </div>
  );

  let body;
  if (loading) {
    body = (
      <>
        {header(t("inbox.queue.today"))}
        <Skeleton className="mx-1.5 mb-3 mt-2 h-2.5 w-[70px]" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mb-1 grid grid-cols-[36px_minmax(0,1fr)_40px] items-center gap-3 px-3 py-[11px]">
            <Skeleton className="size-9 rounded-[10px]" />
            <span className="grid gap-2"><Skeleton className="h-3 w-4/5" /><Skeleton className="h-2.5 w-1/2" /></span>
            <Skeleton className="h-2.5" />
          </div>
        ))}
      </>
    );
  } else if (error || !inbox) {
    body = (
      <div role="alert" className="mx-1.5 my-6 grid justify-items-start gap-2">
        <CloudOff aria-hidden className="size-[26px] text-bad" />
        <b className="text-[14.5px] font-extrabold">{t("inbox.states.errorTitle")}</b>
        <p className="m-0 text-[12.5px] font-medium leading-normal text-fg-muted">{t("inbox.states.errorText")}</p>
        <button type="button" onClick={onRetry} className={btn("ghost")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </div>
    );
  } else {
    const tools = (
      <>
        <label className="mb-2 flex h-9 items-center gap-2 rounded-[10px] px-2.5 shadow-[inset_0_0_0_1px_var(--color-line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--color-brand)] [&>svg]:size-[15px] [&>svg]:text-fg-subtle">
          <Search aria-hidden />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                onQuery("");
              }
            }}
            placeholder={t("inbox.queue.search")}
            aria-label={t("inbox.queue.search")}
            className="w-full min-w-0 border-0 bg-transparent p-0 text-[13px] font-semibold placeholder:font-medium placeholder:text-fg-subtle focus:ring-0"
          />
          {query ? (
            <button type="button" onClick={() => onQuery("")} aria-label={t("inbox.queue.clearSearch")} className="-m-1.5 grid place-items-center rounded p-1.5 text-fg-subtle hover:text-fg [&_svg]:size-3.5"><X /></button>
          ) : (
            <Kbd>/</Kbd>
          )}
        </label>
        <div role="group" aria-label={t("inbox.queue.kinds")} className="mb-3 flex flex-wrap gap-1">
          {CHIP_CODES.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={kind === code}
              onClick={() => onKind(kind === code ? null : code)}
              className={cn(chip(kind === code), "h-[26px] rounded-[7px] shadow-none", kind !== code && "bg-soft")}
            >
              {t(`chip.${code}`)}
            </button>
          ))}
        </div>
      </>
    );

    const partial = failed.length ? (
      <div role="status" className="mb-2 flex items-start gap-2 rounded-[10px] bg-warn-subtle p-2.5 text-xs font-medium leading-snug text-warn-strong [&>svg]:mt-px [&>svg]:size-[15px] [&>svg]:shrink-0">
        <TriangleAlert aria-hidden />
        <span>
          <b className="font-extrabold">{t("inbox.states.partial", { kind: failed.map((s) => t(`source.${s}`)).join(", ") })}</b> · {t("inbox.states.partialRest")}
        </span>
        <button type="button" onClick={onRetry} className="-my-1 ml-auto inline-flex min-h-6 items-center whitespace-nowrap font-extrabold hover:underline">{t("common.retry")}</button>
      </div>
    ) : null;

    const clear = (
      <button type="button" onClick={() => { onQuery(""); onKind(null); }} className={btn("ghost", "sm")}>{t("inbox.states.clearFilters")}</button>
    );

    let list;
    if (!groups.length) {
      if (searching) {
        list = (
          <div className="mx-1.5 my-5 grid justify-items-start gap-2">
            <b className="text-[13.5px] font-extrabold">{t("inbox.states.noMatch", { q: query.trim() })}</b>
            {clear}
          </div>
        );
      } else if (kind) {
        list = (
          <div className="mx-1.5 my-5 grid justify-items-start gap-2">
            <b className="text-[13.5px] font-extrabold">{t("inbox.states.noMatchKind")}</b>
            {clear}
          </div>
        );
      } else {
        const others = lockedCourse ? [] : inbox.courses.filter((c) => c.courseId !== course && c.waiting > 0);
        list = <ZeroQueue course={courseInfo} others={others} onCourse={onCourse} />;
      }
    } else if (scope === "course") {
      const first = groups[0];
      list = URGENCY_ORDER.map((u) => {
        const inGroup = groups.filter((g) => g.urgency === u);
        if (!inGroup.length) return null;
        return (
          <div key={u}>
            <h3 className="mx-1.5 mb-1.5 mt-3 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.06em] text-fg-muted">
              <i aria-hidden className={cn("size-[7px] rounded-full", URGENCY_DOT[u])} />
              {t(`urgency.${u}`)}
              <span className="ml-auto text-fg-subtle">{inGroup.length}</span>
            </h3>
            {inGroup.map((g) => card(g, g === first))}
          </div>
        );
      });
    } else if (scope === "all") {
      const byCourse = new Map<string, InboxGroup[]>();
      for (const g of groups) byCourse.set(g.courseId, [...(byCourse.get(g.courseId) ?? []), g]);
      list = [...byCourse.entries()].map(([courseId, list2]) => {
        const info = inbox.courses.find((c) => c.courseId === courseId);
        const waiting = list2.reduce((sum, g) => sum + g.count, 0);
        return (
          <div key={courseId}>
            <h3 className="mx-1 mb-2 mt-3.5 flex items-center gap-2 text-xs font-extrabold first:mt-1">
              {info?.thumbnailUrl ? <img src={info.thumbnailUrl} alt="" className="size-[22px] rounded-md object-cover" /> : <BookOpen aria-hidden className="size-4 text-fg-subtle" />}
              <span className="truncate">{info?.title ?? list2[0].courseTitle}</span>
              <span className="ml-auto whitespace-nowrap font-bold text-fg-subtle">{t("inbox.queue.courseWaiting", { n: waiting })}</span>
            </h3>
            {list2.slice(0, PER_COURSE).map((g) => card(g))}
            {list2.length > PER_COURSE ? (
              <button type="button" onClick={() => onCourse(courseId)} className="mb-2 block px-3 py-1.5 text-xs font-bold text-brand hover:underline">
                {t("inbox.queue.moreOfCourse", { n: list2.length - PER_COURSE })}
              </button>
            ) : null}
          </div>
        );
      });
    } else {
      list = groups.map((g) => card(g));
    }

    const title = lockedCourse ? t("course.work.title") : scope === "find" ? t("inbox.queue.results") : scope === "all" ? t("inbox.queue.allCourses") : t("inbox.queue.today");
    // the "~m phút" estimate is dropped when there is nothing to estimate
    const meta = lockedCourse
      ? t(minutes ? "course.work.summary" : "course.work.summaryNoTime", { n: groups.reduce((sum, g) => sum + g.count, 0), m: minutes })
      : scope === "all" && groups.length
        ? t("inbox.queue.summaryAll", { n: groups.length, c: courseCount })
        : t(minutes ? "inbox.queue.summary" : "inbox.queue.summaryNoTime", { n: groups.length, m: minutes });

    body = (
      <>
        {header(title, meta)}
        {tools}
        {partial}
        {list}
        {inbox.doneToday > 0 ? (
          <Link
            to="/instructor/inbox/done?days=1"
            className="mt-3 flex items-center gap-2 rounded-[10px] border border-dashed border-line px-3 py-2.5 text-[12.5px] font-bold text-fg-muted hover:bg-soft [&>svg]:size-[15px]"
          >
            <CircleCheck aria-hidden className="text-ok" />
            {t("inbox.queue.doneToday")}
            <span className="text-fg-subtle">{inbox.doneToday}</span>
            <ChevronDown aria-hidden className="ml-auto -rotate-90 text-fg-subtle" />
          </Link>
        ) : null}
      </>
    );
  }

  return (
    <aside aria-label={t("inbox.queue.label")} className="h-full min-h-0 overflow-y-auto bg-surface p-3 shadow-[1px_0_0_var(--color-line)]">
      <div role="presentation" onKeyDown={onKeyDown} className="contents">
        {body}
      </div>
    </aside>
  );
}

function ZeroQueue({ course, others, onCourse }: { course?: InboxCourse; others: InboxCourse[]; onCourse: (course: string) => void }) {
  const { t } = useTranslation("studio");
  return (
    <div className="mx-1.5 my-6 grid justify-items-start gap-2">
      <CircleCheck aria-hidden className="size-[26px] text-ok" />
      <b className="text-[14.5px] font-extrabold">{course ? t("inbox.states.courseClear", { course: course.title }) : t("inbox.states.nothing")}</b>
      {others.length ? (
        <>
          <p className="m-0 text-[12.5px] font-medium text-fg-muted">{t("inbox.states.othersLeft")}</p>
          {others.map((c) => (
            <button
              key={c.courseId}
              type="button"
              onClick={() => onCourse(c.courseId)}
              className="grid h-11 w-full grid-cols-[24px_minmax(0,1fr)_auto_16px] items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13px] font-bold shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-soft [&>svg]:size-[15px] [&>svg]:text-fg-subtle"
            >
              {c.thumbnailUrl ? <img src={c.thumbnailUrl} alt="" className="size-6 rounded-md object-cover" /> : <BookOpen aria-hidden />}
              <span className="truncate">{c.title}</span>
              <span className="whitespace-nowrap font-extrabold text-brand">{t("inbox.queue.courseWaiting", { n: c.waiting })}</span>
              <ArrowRight aria-hidden />
            </button>
          ))}
        </>
      ) : null}
    </div>
  );
}
