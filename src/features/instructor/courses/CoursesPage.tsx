import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CloudOff, Library, Plus, RefreshCw, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { CourseApi } from "@/shared/api/endpoints/course-api";
import { usePageTitle } from "@/shared/components/PageTitle";
import type { InstructorCourseRow, InstructorCourseSort } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import { clockTime, integer, isoDay } from "../lib/studio-format";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ListFooter } from "../ui/ListFooter";
import { BulkBar } from "./BulkBar";
import { useCourseActions } from "./course-actions";
import { CourseFilterBar, type CourseFilters } from "./CourseFilterBar";
import { lifecycleDateText } from "./course-format";
import {
  downloadCsv,
  hasFilters,
  PAGE_SIZES,
  parseListState,
  toListParams,
  useCategories,
  useCoursesRefresh,
  useInstructorCourses,
  useInvitations,
  useRevenue30,
} from "./courses-data";
import { CourseTable } from "./CourseTable";
import { InvitationList } from "./InvitationList";

const blank = "grid justify-items-center gap-2.5 px-6 py-20 text-center [&>svg]:size-10 [&>svg]:text-line-strong";

/**
 * Nội dung khoá học (/instructor/courses, ky-courses): the Khoá học and Lời mời tabs, the filter row, the Content
 * table with hover actions and the ⋯ menu, the bulk bar. Every filter, the sort and the page live in the URL.
 */
export function CoursesPage() {
  const { t, i18n } = useTranslation("studio");
  usePageTitle(t("courses.title"));
  const lang = i18n.language;
  const [params, setParams] = useSearchParams();
  const state = parseListState(params);
  const listParams = toListParams(state);
  const now = useNow();
  const addToast = useToastStore((s) => s.addToast);
  const refresh = useCoursesRefresh();

  const list = useInstructorCourses(listParams);
  const invitations = useInvitations();
  const revenue = useRevenue30();
  const categories = useCategories();
  const actions = useCourseActions();
  const [selected, setSelected] = useState<Map<string, InstructorCourseRow>>(new Map());
  const [archiving, setArchiving] = useState(false);

  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;
  const total = meta?.totalElements ?? 0;
  const filtered = hasFilters(state);
  const money = useMemo(() => new Map((revenue.data?.byCourse ?? []).map((c) => [c.courseId, c.gross])), [revenue.data]);

  /** Patches the URL; any filter or size change goes back to page 1 and drops the selection. */
  function update(patch: Record<string, string | string[] | null>, keepPage = false) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          next.delete(key);
          if (Array.isArray(value)) value.forEach((v) => next.append(key, v));
          else if (value) next.set(key, value);
        }
        if (!keepPage) next.delete("page");
        if ("q" in patch) next.delete("query");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
    if (!keepPage) setSelected(new Map());
  }

  function onFilters(patch: Partial<CourseFilters>) {
    const next: Record<string, string | string[] | null> = {};
    if (patch.q !== undefined) next.q = patch.q || null;
    if (patch.lifecycle) next.lifecycle = patch.lifecycle;
    if (patch.role) next.role = patch.role;
    if (patch.categoryId !== undefined) next.category = patch.categoryId || null;
    update(next);
  }

  function clearFilters() {
    update({ q: null, lifecycle: null, role: null, category: null });
  }

  function onSort(sort: InstructorCourseSort) {
    const dir = state.sort === sort && state.dir === "desc" ? "asc" : "desc";
    update({ sort: sort === "date" ? null : sort, dir: dir === "desc" ? null : dir }, true);
  }

  function select(id: string, on: boolean) {
    setSelected((prev) => {
      const next = new Map(prev);
      const row = rows.find((r) => r.id === id);
      if (on && row) next.set(id, row);
      else next.delete(id);
      return next;
    });
  }

  function selectAll(on: boolean) {
    setSelected((prev) => {
      const next = new Map(prev);
      for (const row of rows) {
        if (on) next.set(row.id, row);
        else next.delete(row.id);
      }
      return next;
    });
  }

  const revenueFor = (row: InstructorCourseRow) => {
    if (row.myRole !== "OWNER") return null;
    if (revenue.isPending) return undefined;
    return { gross: revenue.isError ? 0 : (money.get(row.id) ?? 0) };
  };

  const picked = [...selected.values()];
  const canArchive = picked.length > 0 && picked.every((r) => r.lifecycle === "LIVE" && r.myRole === "OWNER");

  function exportCsv() {
    const header = ["ID", t("courses.col.course"), t("courses.col.status"), t("courses.col.date"), t("courses.col.learners"), t("courses.col.waiting"), t("courses.col.revenue")];
    downloadCsv(
      `cinx-courses-${isoDay(new Date())}.csv`,
      header,
      picked.map((r) => {
        const gross = revenueFor(r);
        return [r.id, r.title, t(`courses.lifecycle.${r.lifecycle}`), lifecycleDateText(r, now, t), r.learners, r.waiting, gross ? gross.gross : null];
      }),
    );
  }

  async function archiveSelected() {
    const results = await Promise.allSettled(picked.map((r) => CourseApi.archiveCourse(r.id)));
    const failed = picked.filter((_, i) => results[i].status === "rejected");
    const done = picked.length - failed.length;
    if (!failed.length) addToast(t("courses.bulk.archived", { n: done, count: done }), "success");
    else addToast(t("courses.bulk.archivedPartial", { n: done, m: picked.length, names: failed.map((r) => r.title).join(", ") }), done ? "warning" : "error");
    setSelected(new Map(failed.map((r) => [r.id, r])));
    await refresh();
  }

  const tabLink = (tab: "courses" | "invitations", label: string, count: number | undefined) => {
    const current = state.tab === tab;
    return (
      <Link
        to={tab === "courses" ? "/instructor/courses" : "/instructor/courses?tab=invitations"}
        aria-current={current ? "page" : undefined}
        className={cn(
          "relative inline-flex h-10 items-center gap-1.5 text-sm font-semibold",
          current ? "text-brand after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded-t-[3px] after:bg-brand" : "text-fg-muted hover:text-fg",
        )}
      >
        {label}
        {count !== undefined ? <b className="text-[12.5px] font-medium text-fg-subtle">{integer(count, lang)}</b> : null}
      </Link>
    );
  };

  const head = (
    <>
      <h1 className="m-0 mb-2.5 text-[22px] font-bold leading-tight">{t("courses.title")}</h1>
      <nav aria-label={t("courses.title")} className="flex gap-[22px] border-b border-line">
        {tabLink("courses", t("courses.tabs.courses"), list.data && !filtered ? total : undefined)}
        {tabLink("invitations", t("courses.tabs.invitations"), invitations.data?.length)}
      </nav>
    </>
  );

  if (state.tab === "invitations") {
    return (
      <div className="px-7 pb-10 pt-[18px] font-learn max-md:px-4 [&_p]:font-learn">
        {head}
        <InvitationList />
      </div>
    );
  }

  const firstRun = list.isSuccess && total === 0 && !filtered;
  let tableBody;
  if (list.isError && !list.data) {
    const e = toApiError(list.error);
    tableBody = (
      <div role="alert" className={blank}>
        <CloudOff aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("courses.error.title")}</b>
        <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("courses.error.text")}</p>
        <button type="button" onClick={() => void list.refetch()} className={btn("ghost", "md", "mt-1.5")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        <small className="text-xs font-normal text-fg-subtle">
          {t("courses.error.code", { code: e?.code ?? (e ? `HTTP_${e.status}` : "NETWORK_ERROR"), time: clockTime(new Date(list.errorUpdatedAt || now).toISOString(), lang) })}
        </small>
      </div>
    );
  } else if (list.isSuccess && rows.length === 0) {
    tableBody = (
      <div className={blank}>
        <SearchX aria-hidden strokeWidth={1.5} />
        <b className="text-[17px] font-semibold">{t("courses.noMatch.title")}</b>
        <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("courses.noMatch.text")}</p>
        <button type="button" onClick={clearFilters} className={btn("ghost", "md", "mt-1.5")}>{t("courses.noMatch.clear")}</button>
      </div>
    );
  }

  const from = total ? (state.page - 1) * state.size + 1 : 0;
  const to = Math.min(total, state.page * state.size);
  const pages = Math.max(1, meta?.totalPages ?? Math.ceil(total / state.size));

  return (
    <div className="px-7 pb-24 pt-[18px] font-learn max-md:px-4 [&_p]:font-learn">
      {head}
      {firstRun ? (
        <div className={blank}>
          <Library aria-hidden strokeWidth={1.5} />
          <b className="text-[17px] font-semibold">{t("courses.first.title")}</b>
          <p className="m-0 max-w-[460px] text-[13.5px] font-normal leading-relaxed text-fg-muted">{t("courses.first.text")}</p>
          <Link to="/instructor/courses/create" className={btn("primary", "md", "mt-1.5")}><Plus aria-hidden />{t("courses.first.create")}</Link>
          <small className="text-xs font-normal text-fg-subtle">{t("courses.first.hint")}</small>
        </div>
      ) : (
        <>
          <CourseFilterBar
            value={{ q: state.q, lifecycle: state.lifecycle, role: state.role, categoryId: state.categoryId }}
            categories={categories.data ?? []}
            onChange={onFilters}
            onClear={clearFilters}
          />
          <CourseTable
            rows={rows}
            loading={list.isPending}
            revenueFor={revenueFor}
            selected={new Set(selected.keys())}
            onSelect={select}
            onSelectAll={selectAll}
            sort={state.sort}
            dir={state.dir}
            onSort={onSort}
            onAction={actions.start}
            now={now}
          >
            {tableBody}
          </CourseTable>
          {list.isSuccess && rows.length ? (
            <ListFooter
              sizes={PAGE_SIZES}
              size={state.size}
              page={state.page}
              pages={pages}
              from={from}
              to={to}
              total={total}
              onSize={(n) => update({ size: n === 30 ? null : String(n) })}
              onPage={(p) => update({ page: String(p) }, true)}
            />
          ) : null}
        </>
      )}
      <BulkBar count={selected.size} canArchive={canArchive} onExport={exportCsv} onArchive={() => setArchiving(true)} onClear={() => setSelected(new Map())} />
      {archiving ? (
        <ConfirmDialog title={t("courses.bulk.archiveConfirm", { n: picked.length, count: picked.length })} confirmLabel={t("courses.bulk.archive")} onConfirm={archiveSelected} onClose={() => setArchiving(false)}>
          <p className="m-0">{t("course.settings.archiveText")}</p>
        </ConfirmDialog>
      ) : null}
      {actions.dialogs}
    </div>
  );
}
