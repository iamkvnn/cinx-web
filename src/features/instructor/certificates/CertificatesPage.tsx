import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpDown, Award, CircleCheck, CloudOff, ListFilter, RefreshCw, Settings2, TriangleAlert } from "lucide-react";
import { Select, SelectItem } from "@/shared/ui/Field";
import { useTranslation } from "react-i18next";
import { CertificateApi } from "@/shared/api/endpoints/learning-api";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CertificateConditionsRequest } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { PAGE_SIZES } from "../courses/courses-data";
import { CertificateConditionsDialog } from "../inbox/tools/CertificateConditionsDialog";
import { useCertificateConditions } from "../inbox/inbox-data";
import { looksLowercase } from "../inbox/tools/certificate-rules";
import { studioKeys, useInbox, useStudioRefresh } from "../lib/studio-keys";
import { useNow } from "../lib/use-now";
import { btn } from "../ui/classes";
import { ListFooter } from "../ui/ListFooter";
import { CertificateBulkBar } from "./CertificateBulkBar";
import { CertificateTable, type CertRowView } from "./CertificateTable";
import { CourseFilterMenu, type CertCourseOption } from "./CourseFilterMenu";
import { StatusTabs } from "./StatusTabs";
import {
  certKeys,
  defaultDir,
  parseCertState,
  useCertificateCounts,
  useCertificateList,
  useConditionsByCourse,
  useLearnerDirectory,
  writeCertState,
  type CertState,
  type CertView,
} from "./certificate-data";
import { useHotkey } from "@/shared/ui/use-hotkey";

const DEFAULT_CONDITIONS: CertificateConditionsRequest = { minCompletionPercent: 100, minQuizScore: 5, minAssignmentScore: 5, minLabScore: 5, autoApprove: false };

/**
 * /instructor/certificates: every certificate request of the courses you manage, in three tabs. Eligible rows are ticked on
 * arrival; a refusal opens a row below the request (ui-spec.md, layout KA).
 */
export function CertificatesPage() {
  const { t } = useTranslation(["studio", "common"]);
  usePageTitle(t("studio:certPage.title"));
  const queryClient = useQueryClient();
  const refreshStudio = useStudioRefresh();
  const addToast = useToastStore((s) => s.addToast);
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseCertState(params), [params]);
  const pending = state.status === "PENDING";

  const inbox = useInbox();
  const list = useCertificateList(state);
  const counts = useCertificateCounts(state.course);
  const requests = useMemo(() => (list.data?.rows ?? []).filter((r) => r.id), [list.data]);
  const directory = useLearnerDirectory(requests);
  const conditions = useConditionsByCourse(pending ? requests.map((r) => r.courseId ?? "").filter(Boolean) : []);

  const courseCards = inbox.data?.courses ?? [];
  const certGroups = (inbox.data?.groups ?? []).filter((g) => g.kind === "CERTIFICATES");
  const courseOptions: CertCourseOption[] = courseCards.map((c) => ({
    courseId: c.courseId,
    title: c.title,
    thumbnailUrl: c.thumbnailUrl,
    pending: certGroups.filter((g) => g.courseId === c.courseId).reduce((sum, g) => sum + g.count, 0),
  }));

  const cardOf = new Map(courseCards.map((c) => [c.courseId, c]));
  const rows: CertRowView[] = requests.map((r) => {
    const person = directory.people.get(r.userId ?? "");
    const name = person?.name || t("studio:reviews.learner");
    const card = cardOf.get(r.courseId ?? "");
    return {
      id: r.id!,
      request: r,
      name,
      avatarUrl: person?.avatarUrl,
      courseTitle: card?.title ?? "—",
      courseImage: card?.thumbnailUrl ?? null,
      checks: r.checks,
      cond: conditions.get(r.courseId ?? ""),
      eligible: Boolean(r.checks?.eligible),
      lowercase: looksLowercase(name),
    };
  });

  const eligibleRows = rows.filter((r) => r.eligible);
  const shown = state.view === "eligible" ? eligibleRows : state.view === "review" ? rows.filter((r) => !r.eligible) : rows;

  // ticked rows: the eligible ones until the instructor picks otherwise; any change of the list starts over
  const listKey = writeCertState(state);
  const [selection, setSelection] = useState<{ key: string; ids: Set<string> } | null>(null);
  const picked = selection?.key === listKey ? selection.ids : null;
  const setPicked = (ids: Set<string> | null) => setSelection(ids ? { key: listKey, ids } : null);
  const selected = pending ? (picked ?? new Set(eligibleRows.map((r) => r.id))) : new Set<string>();
  const selectedIds = shown.filter((r) => selected.has(r.id)).map((r) => r.id);

  const [rejecting, setRejecting] = useState<string | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [batchRunning, setBatchRunning] = useState(false);
  const [editingConditions, setEditingConditions] = useState(false);

  const update = (patch: Partial<CertState>, push = false) => {
    const next: CertState = { ...state, ...patch };
    if (patch.status && patch.status !== state.status) {
      next.dir = defaultDir(next.status);
      next.view = "all";
    }
    if (patch.page === undefined) next.page = 1;
    setParams(new URLSearchParams(writeCertState(next)), { replace: !push, preventScrollReset: true });
  };
  const hrefFor = (status: CertState["status"]) => {
    const query = writeCertState({ ...state, status, dir: defaultDir(status), view: "all", page: 1 });
    return query ? `?${query}` : "?";
  };

  const afterDecision = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: certKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["studio", "cert-requests"] }),
      refreshStudio(),
    ]);
  }, [queryClient, refreshStudio]);

  const nameOf = (id: string) => rows.find((r) => r.id === id)?.name ?? "";
  const setBusyIds = (ids: string[], on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const reasonFor = (message: string | undefined) => (message?.includes("PENDING state") ? t("studio:certPage.error.notPending") : t("studio:certPage.error.approveFailed"));

  async function approveOne(id: string) {
    if (busy.has(id)) return;
    setBusyIds([id], true);
    setRowErrors((prev) => ({ ...prev, [id]: "" }));
    try {
      await CertificateApi.approveCertificate(id);
      addToast(t("studio:certPage.toast.approved", { name: nameOf(id) }), "success");
      await afterDecision();
    } catch (error) {
      const api = toApiError(error);
      if (api?.status === 403) addToast(t("studio:certPage.error.forbidden"), "error");
      else if (api?.code === "CERTIFICATE_REQUEST_NOT_PENDING") setRowErrors((prev) => ({ ...prev, [id]: t("studio:certPage.error.notPending") }));
      else addToast(t("studio:certPage.error.approveFailed"), "error");
    } finally {
      setBusyIds([id], false);
    }
  }

  async function approveMany(ids: string[]) {
    if (!ids.length || batchRunning) return;
    if (ids.length === 1) return approveOne(ids[0]);
    setBatchRunning(true);
    setBusyIds(ids, true);
    setRowErrors({});
    try {
      const results = (await CertificateApi.approveBatch(ids)).data?.results ?? [];
      const failed = results.filter((r) => !r.ok);
      setRowErrors(Object.fromEntries(failed.map((r) => [r.requestId, reasonFor(r.error ?? undefined)])));
      const ok = results.length - failed.length;
      addToast(failed.length ? t("studio:certPage.toast.batchPartial", { ok, n: ids.length, f: failed.length }) : t("studio:certPage.toast.batch", { ok, n: ids.length }), failed.length ? "warning" : "success");
      await afterDecision();
    } catch (error) {
      addToast(toApiError(error)?.status === 403 ? t("studio:certPage.error.forbidden") : t("studio:certPage.error.approveFailed"), "error");
    } finally {
      setBusyIds(ids, false);
      setBatchRunning(false);
    }
  }

  async function reject(id: string, reason: string) {
    await CertificateApi.rejectCertificate(id, reason);
    setRejecting(null);
    addToast(t("studio:certPage.toast.rejected", { name: nameOf(id) }), "success");
    await afterDecision();
  }

  // A approves the ticked rows when focus is not in a field and no dialog is open
  useHotkey("a", () => void approveMany(selectedIds), true, { inside: "[role=dialog]" });

  const onSelect = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setPicked(next);
  };
  const onSelectAll = (on: boolean) => setPicked(on ? new Set(shown.map((r) => r.id)) : new Set());

  const total = list.data?.total ?? 0;
  const from = total ? (state.page - 1) * state.size + 1 : 0;
  const to = Math.min(total, state.page * state.size);
  const pages = Math.max(1, list.data?.pages ?? 1);
  useEffect(() => {
    if (list.data && state.page > pages) {
      setParams(new URLSearchParams(writeCertState({ ...state, page: pages })), { replace: true, preventScrollReset: true });
    }
  }, [list.data, pages, state, setParams]);
  const noCertificates = counts.PENDING === 0 && counts.APPROVED === 0 && counts.REJECTED === 0 && !state.course;
  const chosenCourse = courseOptions.find((c) => c.courseId === state.course);

  let body;
  if (list.isPending) {
    body = (
      <div aria-busy className="mt-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="grid min-h-16 grid-cols-[24px_1.1fr_1.5fr_92px_150px_210px_112px_160px] items-center gap-[18px] border-b border-line px-2">
            <Skeleton className="size-4 rounded" /><Skeleton className="h-3.5 w-36" /><Skeleton className="h-3.5 w-56" /><Skeleton className="h-3.5 w-14" /><Skeleton className="h-3.5 w-24" /><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3.5 w-20" /><Skeleton className="ml-auto h-[30px] w-32 rounded-[9px]" />
          </div>
        ))}
      </div>
    );
  } else if (list.isError && !list.data) {
    body = (
      <StateCard
        className="mx-auto my-[70px] max-w-[480px]"
        headingLevel={2}
        tone="error"
        icon={<CloudOff aria-hidden />}
        title={t("studio:certPage.error_load.title")}
        text={t("studio:certPage.error_load.text")}
        actions={<button type="button" onClick={() => void list.refetch()} className={btn("primary")}><RefreshCw aria-hidden />{t("studio:common.retry")}</button>}
      />
    );
  } else if (noCertificates && !list.isFetching) {
    body = (
      <StateCard
        className="mx-auto my-[70px] max-w-[480px]"
        headingLevel={2}
        icon={<Award aria-hidden />}
        title={t("studio:certPage.empty.none.title")}
        text={t("studio:certPage.empty.none.text")}
        actions={<Link to="/instructor/courses" className={btn("primary")}>{t("studio:certPage.empty.none.action")}</Link>}
      />
    );
  } else if (!requests.length && state.view === "all") {
    body = pending ? (
      <StateCard
        className="mx-auto my-[70px] max-w-[480px]"
        headingLevel={2}
        icon={<CircleCheck aria-hidden />}
        title={t("studio:certPage.empty.nothing.title")}
        text={t("studio:certPage.empty.nothing.text")}
        actions={<Link to={hrefFor("APPROVED")} className={btn("ghost")}>{t("studio:certPage.empty.nothing.action")}</Link>}
      />
    ) : (
      <StateCard className="mx-auto my-[70px] max-w-[480px]" headingLevel={2} icon={<Award aria-hidden />} title={t(`studio:certPage.empty.${state.status}`)} />
    );
  } else if (!shown.length) {
    body = (
      <StateCard
        className="mx-auto my-[70px] max-w-[480px]"
        headingLevel={2}
        icon={<ListFilter aria-hidden />}
        title={t("studio:certPage.empty.nomatch.title")}
        text={t("studio:certPage.empty.nomatch.text")}
        actions={<button type="button" onClick={() => update({ view: "all" })} className={btn("ghost")}>{t("studio:certPage.empty.nomatch.action")}</button>}
      />
    );
  } else {
    body = (
      <div className={cn(list.isPlaceholderData && "opacity-60 transition-opacity")}>
        <CertificateTable
          status={state.status}
          rows={shown}
          selected={selected}
          onSelect={onSelect}
          onSelectAll={onSelectAll}
          rejecting={rejecting}
          onOpenReject={setRejecting}
          busy={busy}
          rowErrors={rowErrors}
          onApprove={(id) => void approveOne(id)}
          onReject={reject}
          now={now}
        />
        <ListFooter
          sizes={PAGE_SIZES}
          size={state.size}
          page={state.page}
          pages={pages}
          from={from}
          to={to}
          total={total}
          onSize={(size) => update({ size })}
          onPage={(page) => update({ page }, true)}
        />
      </div>
    );
  }

  const viewTab = (view: CertView, label: string) => (
    <button key={view} type="button" aria-pressed={state.view === view} onClick={() => update({ view })} className={cn("inline-flex h-[30px] items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-bold", state.view === view ? "bg-surface text-fg shadow-[0_1px_2px_rgba(20,19,43,.12)]" : "text-fg-muted hover:text-fg")}>
      {label}
    </button>
  );
  const sortOptions = pending
    ? [{ dir: "asc" as const, label: t("studio:certPage.sort.pendingAsc") }, { dir: "desc" as const, label: t("studio:certPage.sort.pendingDesc") }]
    : [{ dir: "desc" as const, label: t("studio:certPage.sort.newest") }, { dir: "asc" as const, label: t("studio:certPage.sort.oldest") }];

  return (
    <div className="px-7 pb-24 pt-[18px] font-learn">
      <div className="flex items-center gap-3">
        <h1 className="m-0 text-[22px] font-bold leading-tight">{t("studio:certPage.title")}</h1>
        <span className="flex-1" />
        {state.course ? (
          <button type="button" onClick={() => setEditingConditions(true)} className={btn("ghost")}>
            <Settings2 aria-hidden />{t("studio:cert.editConditions")}
          </button>
        ) : null}
      </div>
      <div className="mt-3">
        <StatusTabs value={state.status} counts={counts} hrefFor={hrefFor} />
      </div>
      <div className="flex min-h-[52px] flex-wrap items-center gap-2.5">
        <CourseFilterMenu courses={courseOptions} value={state.course} onChange={(course) => update({ course })} />
        {pending ? (
          <span role="group" aria-label={t("studio:cert.filter")} className="inline-flex gap-0.5 rounded-[11px] bg-soft p-[3px]">
            {viewTab("all", t("studio:cert.all", { n: list.data?.allCount ?? 0 }))}
            {viewTab("eligible", t("studio:cert.eligible", { n: list.data?.eligibleCount ?? 0 }))}
            {viewTab("review", t("studio:cert.review", { n: (list.data?.allCount ?? 0) - (list.data?.eligibleCount ?? 0) }))}
          </span>
        ) : null}
        <span className="flex-1" />
        <div className="inline-flex h-9 items-center gap-2 rounded-[10px] bg-surface pl-3.5 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--color-line)]">
          <ArrowUpDown aria-hidden className="size-[15px] text-fg-muted" />
          <span aria-hidden className="text-fg-subtle">{t("studio:certPage.sort.label")}</span>
          <Select
            size="sm"
            value={state.dir}
            onValueChange={(v) => update({ dir: v as CertState["dir"] })}
            aria-label={t("studio:certPage.sort.label")}
            className="h-full w-auto rounded-ctl bg-transparent pl-0 text-sm font-semibold shadow-none"
          >
            {sortOptions.map((o) => <SelectItem key={o.dir} value={o.dir}>{o.label}</SelectItem>)}
          </Select>
        </div>
      </div>
      {directory.failed ? (
        <div role="status" className="mb-1.5 flex items-center gap-2 rounded-xl bg-warn-subtle px-3.5 py-2.5 text-[13px] font-semibold text-warn-strong">
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          {t("studio:certPage.namesNotice", { fallback: t("studio:reviews.learner") })}
          <button type="button" onClick={directory.retry} className="ml-auto font-extrabold underline">{t("studio:common.retry")}</button>
        </div>
      ) : null}
      {body}
      {pending ? <CertificateBulkBar count={selectedIds.length} running={batchRunning} onApprove={() => void approveMany(selectedIds)} onClear={() => setPicked(new Set())} /> : null}
      {editingConditions && state.course && chosenCourse ? (
        <ConditionsEditor
          courseId={state.course}
          courseTitle={chosenCourse.title}
          onClose={() => setEditingConditions(false)}
          onSaved={async (autoApproved) => {
            setPicked(null);
            if (autoApproved) addToast(t("studio:cond.autoApproved", { n: autoApproved }), "success");
            await afterDecision();
          }}
        />
      ) : null}
    </div>
  );
}

interface ConditionsEditorProps {
  courseId: string;
  courseTitle: string;
  onClose: () => void;
  onSaved: (autoApproved: number) => Promise<void>;
}

/** Loads the course's conditions and previews the proposed rules against all pending requests. */
function ConditionsEditor({ courseId, courseTitle, onClose, onSaved }: ConditionsEditorProps) {
  const queryClient = useQueryClient();
  const conditions = useCertificateConditions(courseId);
  const value = conditions.data ?? { courseId, ...DEFAULT_CONDITIONS, updatedAt: null };
  const preview = useCallback(async (request: CertificateConditionsRequest) => {
    const result = (await CertificateApi.previewConditions(courseId, request)).data;
    if (!result) throw new Error("Certificate condition preview was empty");
    return result;
  }, [courseId]);
  if (conditions.isPending) return null;
  return (
    <CertificateConditionsDialog
      courseId={courseId}
      courseTitle={courseTitle}
      value={value}
      onPreview={preview}
      onSave={async (v) => {
        const res = (await CertificateApi.saveConditions(courseId, v)).data;
        if (res) queryClient.setQueryData(studioKeys.certConditions(courseId), res.conditions);
        onClose();
        await onSaved(res?.autoApproved ?? 0);
      }}
      onClose={onClose}
    />
  );
}
