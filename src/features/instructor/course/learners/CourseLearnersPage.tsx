import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, CloudOff, Download, LoaderCircle, RefreshCw, Search, SearchX, Users, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/stores/toast-store";
import { cn } from "@/shared/lib/utils";
import { integer, isoDay } from "../../lib/studio-format";
import { useNow } from "../../lib/use-now";
import { btn } from "../../ui/classes";
import { downloadCsv, fullDate } from "../../courses/courses-data";
import { useCourse } from "../course-context";
import { LearnerDrawer } from "./LearnerDrawer";
import { LearnerTable } from "./LearnerTable";
import { fetchAllLearners, LEARNER_FILTERS, PAGE_SIZE, parseLearnerState, useCourseLearners } from "./learners-data";

const blank = "grid justify-items-center gap-2.5 px-6 py-16 text-center [&>svg]:size-10 [&>svg]:text-line-strong";

/**
 * Học viên of one course (kz-course ?lrn): search by name, the four segments with their counts, the table and the
 * pager (50 a page); ?learner=<userId> opens the drawer. URL: ?q=&filter=&dir=&page=&learner=.
 */
export function CourseLearnersPage() {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const course = useCourse();
  const [params, setParams] = useSearchParams();
  const state = parseLearnerState(params);
  const now = useNow();
  const addToast = useToastStore((s) => s.addToast);
  const [draft, setDraft] = useState(state.q);
  const [exporting, setExporting] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const learnerId = params.get("learner");

  const query = { page: state.page, size: PAGE_SIZE, q: state.q.trim() || undefined, filter: state.filter, sort: state.sort, dir: state.dir };
  const list = useCourseLearners(course.id, query);
  const data = list.data;
  const rows = data?.items ?? [];
  const total = data?.page.totalElements ?? 0;
  const open = learnerId ? rows.find((r) => r.userId === learnerId) : undefined;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function update(patch: Record<string, string | null>, keepPage = false) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        if (!keepPage) next.delete("page");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  function type(text: string) {
    setDraft(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => update({ q: text.trim() || null, learner: null }), 300);
  }

  function clearSearch() {
    window.clearTimeout(timer.current);
    setDraft("");
    update({ q: null, filter: null, learner: null });
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const all = await fetchAllLearners(course.id, { q: query.q, filter: state.filter, sort: state.sort, dir: state.dir });
      downloadCsv(
        `cinx-learners-${isoDay(new Date())}.csv`,
        [t("course.learners.col.learner"), t("course.learners.col.joined"), t("course.learners.col.progress"), t("course.learners.col.score"), t("course.learners.col.last"), t("course.learners.col.certificate")],
        all.map((r) => [r.name ?? "", fullDate(r.joinedAt), r.progressPercent, r.avgScore, fullDate(r.lastActivityAt), t(`course.learners.cert.${r.certificate}`)]),
      );
    } catch {
      addToast(t("course.learners.csvFailed"), "error");
    } finally {
      setExporting(false);
    }
  }

  let body;
  if (list.isError && !data) {
    body = (
      <div role="alert" className={blank}>
        <CloudOff aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("course.learners.error")}</b>
        <button type="button" onClick={() => void list.refetch()} className={btn("ghost", "md", "mt-1.5")}><RefreshCw aria-hidden />{t("common.retry")}</button>
      </div>
    );
  } else if (data && !rows.length) {
    body =
      data.counts.all === 0 ? (
        <div className={blank}>
          <Users aria-hidden strokeWidth={1.5} />
          <b className="text-[17px] font-semibold">{t("course.learners.empty")}</b>
          <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("course.learners.emptyText")}</p>
        </div>
      ) : (
        <div className={blank}>
          <SearchX aria-hidden strokeWidth={1.5} />
          <b className="text-[17px] font-semibold">{t("course.learners.noMatch")}</b>
          <button type="button" onClick={clearSearch} className={btn("ghost", "md", "mt-1.5")}>{t("course.learners.clearSearch")}</button>
        </div>
      );
  }

  const from = total ? (state.page - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(total, state.page * PAGE_SIZE);
  const pages = Math.max(1, data?.page.totalPages ?? Math.ceil(total / PAGE_SIZE));

  return (
    <div className="px-7 pb-10 pt-[18px] max-md:px-4">
      <div className="mb-[18px] flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[22px] font-bold leading-tight">{t("course.learners.title")}</h1>
        {data ? (
          <span className="text-[13px] font-normal text-fg-subtle">
            {t("course.learners.sub", { n: integer(data.counts.all, lang), count: data.counts.all, m: integer(data.newInLast30Days, lang) })}
          </span>
        ) : null}
        <span className="flex-1" />
        <button type="button" onClick={() => void exportCsv()} disabled={exporting || !data?.counts.all} aria-busy={exporting} className={btn("ghost")}>
          {exporting ? <LoaderCircle aria-hidden className="animate-spin" /> : <Download aria-hidden />}
          {t("course.learners.csv")}
        </button>
      </div>
      <div className="flex min-h-12 flex-wrap items-center gap-2.5 border-b border-line py-1.5">
        <label className="flex h-9 w-[300px] max-w-full items-center gap-2 rounded-lg bg-surface px-[11px] shadow-[inset_0_0_0_1px_var(--color-line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--color-brand)] [&>svg]:size-[15px] [&>svg]:text-fg-subtle">
          <Search aria-hidden />
          <input
            value={draft}
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && draft) {
                e.preventDefault();
                clearSearch();
              }
            }}
            placeholder={t("course.learners.search")}
            aria-label={t("course.learners.search")}
            className="w-full min-w-0 border-0 bg-transparent p-0 text-[13px] font-normal placeholder:text-fg-subtle focus:ring-0"
          />
          {draft ? (
            <button type="button" onClick={clearSearch} aria-label={t("course.learners.clearSearch")} className="text-fg-subtle hover:text-fg [&_svg]:size-3.5"><X aria-hidden /></button>
          ) : null}
        </label>
        <nav aria-label={t("course.learners.segments")} className="flex flex-wrap gap-0.5">
          {LEARNER_FILTERS.map((f) => {
            const on = state.filter === f;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => update({ filter: f === "all" ? null : f, learner: null })}
                className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-lg px-[11px] text-[12.5px] font-medium", on ? "bg-soft text-fg" : "text-fg-muted hover:text-fg")}
              >
                {t(`course.learners.seg.${f}`)}
                {data ? <b className="font-medium text-fg-muted tabular-nums">{integer(data.counts[f], lang)}</b> : null}
              </button>
            );
          })}
        </nav>
      </div>
      <LearnerTable
        rows={rows}
        loading={list.isPending}
        current={learnerId}
        dir={state.dir}
        sorted={state.sort === "joined"}
        onSortJoined={() => update({ sort: null, dir: state.sort === "joined" && state.dir === "desc" ? "asc" : null }, true)}
        onOpen={(userId) => update({ learner: userId }, true)}
        now={now}
      >
        {body}
      </LearnerTable>
      {data && rows.length ? (
        <div className="flex h-[52px] items-center justify-end gap-6 text-[12.5px] font-medium text-fg-muted tabular-nums">
          <span>{t("courses.pager.size", { n: PAGE_SIZE })}</span>
          <span>{t("courses.pager.range", { from, to, total })}</span>
          <span className="flex gap-1">
            <button type="button" disabled={state.page <= 1} onClick={() => update({ page: String(state.page - 1), learner: null }, true)} aria-label={t("courses.pager.prev")} className="grid size-8 place-items-center rounded-lg hover:bg-soft disabled:text-line-strong disabled:hover:bg-transparent [&_svg]:size-4">
              <ChevronLeft aria-hidden />
            </button>
            <button type="button" disabled={state.page >= pages} onClick={() => update({ page: String(state.page + 1), learner: null }, true)} aria-label={t("courses.pager.next")} className="grid size-8 place-items-center rounded-lg hover:bg-soft disabled:text-line-strong disabled:hover:bg-transparent [&_svg]:size-4">
              <ChevronRight aria-hidden />
            </button>
          </span>
        </div>
      ) : null}
      {open ? <LearnerDrawer key={open.userId} courseId={course.id} userId={open.userId} row={open} onClose={() => update({ learner: null }, true)} /> : null}
    </div>
  );
}
