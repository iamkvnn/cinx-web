import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, RotateCcw, WandSparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGradingSuggestion } from "@/features/assistant/instructor/useGradingSuggestion";
import { useAssistantCapabilities, useAutomationSettings, useSetAutomation, useSuggestion, useSuggestionOutcome } from "@/features/assistant/queries";
import { selectCanUseInstructorAssistant, selectUserId, useAuthStore } from "@/features/auth";
import { toApiError } from "@/shared/api/errors";
import { AssignmentApi } from "@/shared/api/endpoints/learning-api";
import type { AssignmentGrading, GradingSubmission, GradingSuggestionPayload } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { studioKeys, useStudioRefresh } from "../../lib/studio-keys";
import { agoLabel, score } from "../../lib/studio-format";
import { Switch } from "../../editor/ui/fields";
import { btn } from "../../ui/classes";
import { Avatar } from "../../ui/StudioBits";
import { useGrading } from "../inbox-data";
import { CriteriaEditor } from "./CriteriaEditor";
import { initialDraft, missingReason, toGradeRequest, withSuggestion, type GradeDraft } from "./grade-draft";
import { GradingSheet } from "./GradingSheet";
import { SubmissionViewer } from "./SubmissionViewer";
import { ToolHeader } from "./ToolHeader";
import type { ToolProps } from "./tool-props";
import { useKeptState } from "./use-kept-state";
import { groupTitle } from "../use-count-label";
import { serverDate } from "@/shared/lib/server-date";

const isToday = (value: string | null, now: number) => Boolean(value) && serverDate(value).toDateString() === new Date(now).toDateString();

/**
 * Chấm bài (sg-studio default): learner chips, the submission viewer and the grading sheet. "Lưu & bài tiếp"
 * (↵ outside the comment, ⌘↵ anywhere) sends PUT …/grade with the version the sheet was opened on, then opens the
 * next ungraded submission; the last one hands the group back to the page.
 */
const NO_DRAFTS: Record<string, GradeDraft> = {};
const NO_APPLIED: Record<string, { id: string; payload: GradingSuggestionPayload }> = {};
const NO_NOTES: Record<string, string> = {};

// a plan without lượt says so; any other skip stays silent and grading works as before
const UPSELL = new Set(["QUOTA", "NOT_IN_PLAN", "DAILY_SHARE"]);

/** The saved draft still says what CozX suggested: every score and the feedback unchanged. */
function keptAsIs(draft: GradeDraft, payload: GradingSuggestionPayload): boolean {
  return draft.feedback.trim() === payload.feedback.trim()
    && payload.criterionScores.every((s) => draft.scores[s.criterionId] === s.points);
}

export function GradeTool({ group, now, onFinished }: ToolProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const queryClient = useQueryClient();
  const refresh = useStudioRefresh();
  const myUserId = useAuthStore(selectUserId);
  const grading = useGrading(group.targetId);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [drafts, setDrafts] = useKeptState("grade:drafts", NO_DRAFTS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<GradingSubmission | null>(null);
  const [editingCriteria, setEditingCriteria] = useState(false);
  const saveRef = useRef<() => void>(() => {});
  const rootRef = useRef<HTMLElement>(null);
  const canAskAssistant = useAuthStore(selectCanUseInstructorAssistant);
  // off by default (legal class high risk): the button appears only once an admin turns the capability on
  const capabilities = useAssistantCapabilities("instructor_grading", canAskAssistant);
  const canSuggest = Boolean(capabilities.data?.capabilities.some((c) => c.id === "instructor.grading_assist"));
  const grader = useGradingSuggestion();
  // CozX's background grade, made when the learner sent the work; it fills the draft when the submission opens
  const automation = useAutomationSettings("ASSIGNMENT", canSuggest ? group.targetId : undefined, group.courseId);
  const setAutomation = useSetAutomation("ASSIGNMENT", group.targetId, group.courseId);
  const gradingOn = Boolean(automation.data?.items.find((i) => i.kind === "GRADING")?.enabled);
  // the background grade that filled a draft, by submission, to report on save whether it was kept or edited
  const [applied, setApplied] = useKeptState("grade:applied", NO_APPLIED);
  const [notes, setNotes] = useKeptState("grade:notes", NO_NOTES);

  const data = grading.data;
  const criteria = data?.criteria ?? [];
  const subs = data?.submissions ?? [];
  const ungraded = subs.filter((s) => s.score === null);
  const current = subs.find((s) => s.id === currentId) ?? ungraded[0] ?? subs[0];
  const draft = current ? (drafts[current.id] ?? initialDraft(current, criteria)) : null;
  const background = useSuggestion<GradingSuggestionPayload>("GRADING", current?.score === null ? current.id : undefined, canSuggest);
  const backgroundOutcome = useSuggestionOutcome("GRADING", current?.id ?? "");
  const chips = subs.filter((s) => s.score === null || isToday(s.gradedAt, now) || s.id === current?.id);
  const gradedToday = subs.filter((s) => s.score !== null && isToday(s.gradedAt, now)).length;
  const nextAfter = (id: string) => {
    const at = ungraded.findIndex((s) => s.id === id);
    return ungraded.slice(at + 1).find((s) => s.id !== id) ?? ungraded.find((s) => s.id !== id);
  };
  const next = current ? nextAfter(current.id) : undefined;
  const graded = subs.filter((s) => s.score !== null);
  const average = graded.length ? graded.reduce((a, s) => a + (s.score ?? 0), 0) / graded.length : null;

  const patchCache = (fn: (d: AssignmentGrading) => AssignmentGrading) =>
    queryClient.setQueryData<AssignmentGrading | null>(studioKeys.grading(group.targetId), (old) => (old ? fn(old) : old));
  const replaceSubmission = (sub: GradingSubmission) => patchCache((d) => ({ ...d, submissions: d.submissions.map((s) => (s.id === sub.id ? sub : s)) }));

  function open(id: string | undefined) {
    setError(null);
    setConflict(null);
    setCurrentId(id ?? null);
  }

  async function save() {
    if (!current || !draft || saving) return;
    if (draft.total === null) return;
    if (missingReason(draft)) return setError(t("grade.errors.reason"));
    setSaving(true);
    setError(null);
    try {
      const res = await AssignmentApi.gradeSubmission(current.id, toGradeRequest(draft, criteria, current.version));
      if (res.data) replaceSubmission(res.data);
      void queryClient.invalidateQueries({ queryKey: studioKeys.editorCriteria(group.courseId, group.targetId) });
      const used = applied[current.id];
      if (used) {
        backgroundOutcome.mutate({ id: used.id, outcome: keptAsIs(draft, used.payload) ? "ACCEPTED" : "EDITED" });
        setApplied(({ [current.id]: _done, ...rest }) => rest);
      }
      setDrafts(({ [current.id]: _saved, ...rest }) => rest);
      void refresh();
      const following = nextAfter(current.id);
      if (following) open(following.id);
      else onFinished();
    } catch (e) {
      const apiError = toApiError(e);
      if (apiError?.code === "SUBMISSION_ALREADY_GRADED") {
        // no `current` in the 409 (contract § Changes 4): reload the view to get the stored grade and version
        const fresh = await grading.refetch();
        const stored = fresh.data?.submissions.find((s) => s.id === current.id);
        setConflict(stored ?? { ...current, score: null });
      } else if (apiError?.code === "GRADE_TOTAL_OUT_OF_RANGE") {
        setError(t("grade.errors.range"));
      } else {
        setError(t("grade.errors.save"));
      }
    } finally {
      setSaving(false);
    }
  }

  // ⌘↵ / Ctrl+↵ saves from anywhere in the tool (the line comment editor keeps its own)
  useEffect(() => {
    saveRef.current = () => void save();
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !document.querySelector("[role=dialog]")) {
        const target = event.target as HTMLElement;
        // a field or overlay outside this tool (search box, drawer, menu) keeps its own ⌘↵
        if (target.closest("[role=alertdialog], [aria-modal=true], [role=menu]")) return;
        if (!rootRef.current?.contains(target) && target.closest("input, textarea, select, [contenteditable=true]")) return;
        event.preventDefault();
        saveRef.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // a ready background grade fills an untouched draft once, as the button's suggestion does
  useEffect(() => {
    const suggestion = background.data;
    const rubric = data?.criteria ?? [];
    if (!current || !suggestion || suggestion.status !== "READY" || suggestion.outcome || !suggestion.payload) return;
    if (suggestion.subjectId !== current.id || drafts[current.id] || applied[current.id] || rubric.length === 0) return;
    const payload = suggestion.payload;
    setApplied((all) => ({ ...all, [current.id]: { id: suggestion.id, payload } }));
    setNotes((all) => ({ ...all, [current.id]: payload.instructorNote ?? "" }));
    setDrafts((all) => ({ ...all, [current.id]: withSuggestion(initialDraft(current, rubric), rubric, { submissionId: current.id, ...payload }) }));
  }, [background.data, current, drafts, applied, data, setApplied, setDrafts, setNotes]);

  // fills the sheet as a draft; the instructor checks it and saves with the usual button
  async function aiSuggest() {
    if (!current || !data || criteria.length === 0) return;
    const forId = current.id;
    const suggestion = await grader.suggest(t("grade.aiSuggestAsk"), { courseId: data.courseId, lessonId: group.targetId, submissionId: forId });
    if (!suggestion) return;
    setNotes((all) => ({ ...all, [forId]: suggestion.instructorNote ?? "" }));
    setDrafts((all) => {
      const base = all[forId] ?? initialDraft(subs.find((s) => s.id === forId) ?? current, criteria);
      return { ...all, [forId]: withSuggestion(base, criteria, suggestion) };
    });
  }

  async function addComment(c: { attachmentId: string; line: number; text: string }) {
    if (!current) return;
    const res = await AssignmentApi.addLineComment(current.id, { attachmentId: c.attachmentId, line: c.line, content: c.text });
    const comment = res.data;
    if (comment) patchCache((d) => ({ ...d, submissions: d.submissions.map((s) => (s.id === current.id ? { ...s, comments: [...s.comments, comment] } : s)) }));
  }

  async function deleteComment(commentId: string) {
    if (!current) return;
    try {
      await AssignmentApi.deleteLineComment(current.id, commentId);
      patchCache((d) => ({ ...d, submissions: d.submissions.map((s) => (s.id === current.id ? { ...s, comments: s.comments.filter((x) => x.id !== commentId) } : s)) }));
    } catch {
      setError(t("grade.commentDeleteFailed"));
    }
  }

  const header = (
    <ToolHeader
      kind="GRADING"
      title={groupTitle(group, t)}
      subtitle={t("tool.courseScale", { course: group.courseTitle })}
      focusKey={group.key}
      progress={data ? { label: t("tool.progressGrade", { done: gradedToday, total: gradedToday + ungraded.length, m: ungraded.length * 3 }), value: gradedToday / Math.max(1, gradedToday + ungraded.length) } : undefined}
    />
  );

  if (grading.isPending) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_360px] max-lg:grid-cols-1">
          <div className="grid content-start gap-3 p-[22px]"><Skeleton className="h-10" /><Skeleton className="h-[360px] rounded-xl" /></div>
          <div className="grid content-start gap-3 bg-surface p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-7" />)}<Skeleton className="h-[90px]" /></div>
        </div>
      </section>
    );
  }
  if (grading.isError || !data || !current || !draft) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        {header}
        <StateCard tone="error" icon={<RotateCcw />} title={t("tool.loadError")} actions={<button type="button" onClick={() => void grading.refetch()} className={btn("ghost")}>{t("common.retry")}</button>} />
      </section>
    );
  }

  const notice = conflict ? (
    <div role="alert" className="grid gap-2 rounded-[10px] bg-warn-subtle p-3 text-xs font-semibold text-warn-strong">
      <b className="text-[13px] font-extrabold">{t("grade.errors.conflict")}</b>
      {conflict.score !== null ? <span>{t("grade.errors.conflictScore", { v: score(conflict.score, lang) })}</span> : null}
      <span className="flex gap-1.5">
        <button type="button" onClick={() => setConflict(null)} className={btn("ghost", "sm")}>{t("grade.regrade")}</button>
        {next ? <button type="button" onClick={() => open(next.id)} className={btn("plain", "sm")}>{t("grade.nextOne")}</button> : null}
      </span>
    </div>
  ) : null;

  return (
    <section ref={rootRef} className="flex min-h-0 flex-1 flex-col max-lg:scroll-pb-28 max-lg:overflow-y-auto">
      {header}
      <div role="group" aria-label={t("grade.learners")} className="flex gap-1.5 overflow-x-auto bg-surface px-[22px] py-2.5 shadow-[0_1px_0_var(--color-line)]">
        {chips.map((s) => {
          const isCurrent = s.id === current.id;
          const done = s.score !== null;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={isCurrent}
              onClick={() => open(s.id)}
              className={cn(
                "inline-flex h-[34px] shrink-0 items-center gap-2 rounded-full pl-1 pr-3 text-[12.5px] font-bold",
                isCurrent ? "bg-ink text-white" : done ? "bg-ok-subtle text-ok-strong" : "text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg",
              )}
            >
              <Avatar src={s.learnerAvatarUrl} name={s.learnerName} size={26} />
              {s.learnerName}
              {done ? <b className="font-extrabold">{score(s.score!, lang)}</b> : null}
            </button>
          );
        })}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_360px] max-lg:grid-cols-1">
        <SubmissionViewer
          key={current.id}
          submission={current}
          comments={current.comments}
          onAddComment={addComment}
          onDeleteComment={(id) => void deleteComment(id)}
          myUserId={myUserId}
          now={now}
        />
        <GradingSheet
          key={`sheet-${current.id}`}
          criteria={criteria}
          value={draft}
          onChange={(d) => setDrafts((all) => ({ ...all, [current.id]: d }))}
          onSave={() => void save()}
          onSkip={() => (next ? open(next.id) : undefined)}
          saving={saving}
          error={error}
          notice={notice}
          nextLabel={next ? t("grade.next", { name: next.learnerName, when: agoLabel(next.submissionTime, now, t) }) : undefined}
          onEditCriteria={graded.length ? undefined : () => setEditingCriteria(true)}
          criteriaEditor={
            editingCriteria ? (
              <CriteriaEditor
                lessonId={group.targetId}
                criteria={criteria}
                onCancel={() => setEditingCriteria(false)}
                onSaved={(list) => {
                  patchCache((d) => ({ ...d, criteria: list }));
                  void queryClient.invalidateQueries({ queryKey: studioKeys.editorCriteria(group.courseId, group.targetId) });
                  // only this assignment's drafts follow the old criteria
                  setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !subs.some((s) => s.id === id))));
                  setEditingCriteria(false);
                }}
              />
            ) : undefined
          }
          stats={graded.length && average !== null ? t("grade.stats", { n: graded.length, avg: score(average, lang) }) : undefined}
          assist={
            canSuggest && criteria.length > 0 ? (
              <div className="grid gap-1.5">
                <button type="button" onClick={() => void aiSuggest()} disabled={grader.suggesting} className={btn("ghost", "sm")}>
                  {grader.suggesting ? <LoaderCircle aria-hidden className="animate-spin" /> : <WandSparkles aria-hidden />}
                  {grader.suggesting ? t("grade.aiSuggesting") : t("grade.aiSuggest")}
                </button>
                {draft.aiAssisted ? <small className="text-[11.5px] font-medium text-fg-subtle">{t(current && applied[current.id] ? "grade.bg.hint" : "grade.aiSuggestHint")}</small> : null}
                {draft.aiAssisted && current && notes[current.id] ? (
                  <small role="note" className="rounded-md bg-warn-subtle px-2 py-1.5 text-xs font-semibold text-warn-strong">
                    {t("grade.aiNote", { note: notes[current.id] })}
                  </small>
                ) : null}
                {gradingOn && background.data?.status === "SKIPPED" && UPSELL.has(background.data.skipReason ?? "") ? (
                  <small className="text-xs font-medium text-fg-subtle">{t(`grade.bg.skipped.${background.data.skipReason}`)}</small>
                ) : null}
                {automation.data ? (
                  <Switch
                    id={`auto-grade-${group.targetId}`}
                    checked={gradingOn}
                    disabled={setAutomation.isPending}
                    onChange={(enabled) => setAutomation.mutate({ kind: "GRADING", enabled })}
                    label={t("grade.bg.switch")}
                  />
                ) : null}
                {grader.error ? (
                  <small role="alert" className="text-xs font-bold text-bad">
                    {t(`grade.aiSuggestError.${grader.error}`, { defaultValue: t("grade.aiSuggestError.default") })}
                  </small>
                ) : null}
              </div>
            ) : undefined
          }
        />
      </div>
    </section>
  );
}
