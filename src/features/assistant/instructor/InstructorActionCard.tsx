import { CourseSourceNote } from "./CourseSourceNote";
import { QuizDraftFields, QuizDraftPreview } from "./QuizDraft";
import { videoTimeProblem } from "./video-time";
import { VideoQuestionsFields, VideoQuestionsPreview } from "./VideoQuestions";
import { applyAgentChanges } from "../agent/changes";
import { useLabReload } from "@/features/instructor/editor/lessons/lab/cozx/reload";
import { LabDraftPreview } from "./LabDraft";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Captions, Check, FileText, FlaskConical, MessageCircleQuestion, ListTree, ListChecks, Pencil, CircleHelp, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { toApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/utils";
import type { PendingActionStatus, QuizQuestionPreview } from "@/shared/types";

type Source = { materialId: string; file: string; locator: string };
type Option = { optionText: string; isCorrect: boolean };
type JobsResult = { started?: number; skipped?: number; failed?: number };

const SUBTITLE_ACTIONS = new Set(["subtitle.generate", "subtitle.translate"]);
// approved or declined as proposed: no edit form
const NOT_EDITABLE = new Set(["course.add_outline", "lab.write", ...SUBTITLE_ACTIONS]);

interface InstructorActionCardProps {
  action: { id: string; type: string; version: number; preview: Record<string, unknown>; status?: PendingActionStatus };
  onDecided?: (status: PendingActionStatus) => void;
}

/**
 * Review, edit and approve what the copilot proposed. An edit is a PATCH of the draft (a new version), so what is
 * approved is exactly what the instructor saw; approving runs it in learning with the instructor's own rights.
 */
/** One entry per file with its passages: "notes.docx (§1, §25)". */
function byFile(sources: Source[]): string {
  const files = new Map<string, string[]>();
  for (const s of sources) files.set(s.file, [...(files.get(s.file) ?? []), ...(s.locator ? [s.locator] : [])]);
  return [...files].map(([file, at]) => (at.length ? `${file} (${[...new Set(at)].join(", ")})` : file)).join(" · ");
}

export function InstructorActionCard({ action, onDecided }: InstructorActionCardProps) {
  const { t } = useTranslation("assistant");
  const [version, setVersion] = useState(action.version);
  const [preview, setPreview] = useState(action.preview);
  const [state, setState] = useState<"open" | "busy" | "done" | "dismissed" | "failed" | "ended">(
    action.status && action.status !== "PENDING" ? (action.status === "EXECUTED" ? "done" : action.status === "FAILED" ? "ended" : "dismissed") : "open");
  const [error, setError] = useState<string | null>(action.status === "FAILED" ? t("instructor.ended") : null);
  const [editing, setEditing] = useState(false);
  const [payload, setPayload] = useState<Record<string, unknown> | null>(null);
  const [jobs, setJobs] = useState<JobsResult | null>(null);
  const qc = useQueryClient();

  async function startEdit() {
    // the editable fields live in the payload, which the event did not carry
    const full = await AssistantApi.pendingAction<Record<string, unknown>>(action.id).catch(() => undefined);
    if (!full || full.status !== "PENDING") {
      setError(t("instructor.failed"));
      return;
    }
    setPayload(full.payload);
    setVersion(full.version);
    setEditing(true);
  }

  async function saveEdit() {
    if (!payload) return;
    const time = action.type === "video.add_questions" ? videoTimeProblem(payload) : null;
    if (time) {
      setError(t(time.key, time));
      return;
    }
    setError(null);
    setState("busy");
    try {
      const next = await AssistantApi.revise(action.id, { version, payload });
      setVersion(next.version);
      setPreview(next.preview);
      setEditing(false);
      setState("open");
    } catch (e) {
      setError(toApiError(e)?.body?.detail ?? t("instructor.failed"));
      setState("open");
    }
  }

  async function decide(approve: boolean) {
    setState("busy");
    setError(null);
    try {
      const done = approve ? await AssistantApi.approve(action.id, version) : await AssistantApi.reject(action.id, version);
      if (done.status === "PENDING") {
        setVersion(done.version);
        setPreview(done.preview);
        setState("open");
        setError(t("instructor.failed"));
        return;
      }
      if (!approve) setState("dismissed");
      else if (done.status === "EXECUTED") {
        setState("done");
        if (action.type === "lab.write") {
          // the lab editor keeps its own copy: drop what was read and mount it again
          qc.removeQueries({ queryKey: ["studio", "editor"], predicate: (q) => q.queryKey[3] === "lab" || q.queryKey[3] === "lab-kind" });
          useLabReload.getState().bump();
        }
        // the pages that show what was written read it again
        if (done.changed) applyAgentChanges(qc, done.changed);
        if (SUBTITLE_ACTIONS.has(action.type)) {
          setJobs(done.result as JobsResult | null);
          // an open subtitle panel reads its jobs again and starts polling the new ones
          void qc.invalidateQueries({ queryKey: ["studio", "editor"] });
        }
      } else {
        // the server closed the proposal: it can be neither approved nor dismissed again
        setState("ended");
        setError(t(`instructor.errors.${done.errorCode}`, { defaultValue: done.errorDetail ?? t("instructor.ended") }));
      }
      onDecided?.(done.status);
    } catch (e) {
      setState("failed");
      setError(toApiError(e)?.body?.detail ?? t("instructor.failed"));
    }
  }

  const Icon = action.type === "course.add_outline" ? ListTree : action.type === "quiz.add_question" ? CircleHelp
    : action.type === "quiz.write" ? ListChecks
    : action.type === "lab.write" ? FlaskConical
    : action.type === "video.add_questions" ? MessageCircleQuestion : SUBTITLE_ACTIONS.has(action.type) ? Captions : FileText;
  const sources = (preview.sources as Source[] | undefined) ?? [];
  const duplicateOf = (preview as Partial<QuizQuestionPreview>).possibleDuplicateOf;

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-xl bg-canvas p-3 text-[13px] shadow-[0_0_0_1px_var(--color-line)]">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg-subtle"><Icon aria-hidden className="size-3.5" />{t(`instructor.${state === "done" ? "kindDone" : "kind"}.${action.type}`)}</span>

      {action.type === "course.update_summary" || action.type === "course.add_outline" ? <CourseSourceNote preview={preview} /> : null}
      {editing && payload ? (
        <EditFields type={action.type} payload={payload} onChange={setPayload} />
      ) : (
        <Preview type={action.type} preview={preview} />
      )}

      {sources.length ? (
        <small className="text-xs font-semibold text-fg-subtle">{t("instructor.sources")}: {byFile(sources)}</small>
      ) : typeof preview.source === "string" ? (
        <small className="text-xs font-semibold text-fg-subtle">{t("instructor.sources")}: {preview.source}</small>
      ) : null}

      {duplicateOf ? (
        <small className="flex items-start gap-1.5 rounded-lg bg-warn-subtle px-2 py-1.5 text-xs font-bold leading-snug text-warn-strong">
          <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />{t("instructor.possibleDuplicate", { text: duplicateOf })}
        </small>
      ) : null}

      {state === "done" ? (
        <small role="status" className="inline-flex items-center gap-1 text-xs font-bold text-ok-strong">
          <Check aria-hidden className="size-3.5" />
          {jobs ? t("instructor.jobsResult", { started: jobs.started ?? 0, skipped: jobs.skipped ?? 0, failed: jobs.failed ?? 0 }) : t("instructor.done")}
        </small>
      ) : state === "dismissed" ? (
        <small role="status" className="text-xs font-bold text-fg-subtle">{t("instructor.dismissed")}</small>
      ) : state === "ended" ? (
        <small role="alert" className="text-xs font-bold text-bad">{error}</small>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <button type="button" disabled={state === "busy"} onClick={() => void saveEdit()} className="h-8 rounded-[10px] bg-brand px-3 text-xs font-extrabold text-on-brand disabled:opacity-60">{t("instructor.saveEdit")}</button>
              <button type="button" onClick={() => { setEditing(false); setError(null); }} className="h-8 rounded-[10px] px-3 text-xs font-extrabold text-fg-muted hover:bg-soft">{t("instructor.cancel")}</button>
            </>
          ) : (
            <>
              <button type="button" disabled={state === "busy"} onClick={() => void decide(true)} className="h-8 rounded-[10px] bg-brand px-3 text-xs font-extrabold text-on-brand disabled:opacity-60">{t(`instructor.approve.${action.type}`)}</button>
              {!NOT_EDITABLE.has(action.type) ? (
                <button type="button" disabled={state === "busy"} onClick={() => void startEdit()} className="inline-flex h-8 items-center gap-1 rounded-[10px] px-3 text-xs font-extrabold text-fg-muted hover:bg-soft disabled:opacity-60"><Pencil aria-hidden className="size-3.5" />{t("instructor.edit")}</button>
              ) : null}
              <button type="button" disabled={state === "busy"} onClick={() => void decide(false)} className="h-8 rounded-[10px] px-3 text-xs font-extrabold text-fg-muted hover:bg-soft disabled:opacity-60">{t("instructor.dismiss")}</button>
            </>
          )}
          {error ? <small role="alert" className="w-full text-xs font-bold text-bad">{error}</small> : null}
        </div>
      )}
    </div>
  );
}

function Preview({ type, preview }: { type: string; preview: Record<string, unknown> }) {
  const { t } = useTranslation("assistant");
  if (type === "course.update_summary") {
    return (
      <>
        {preview.newTitle ? (
          <p className="m-0 font-semibold">{t("instructor.courseName")}: <s className="text-fg-subtle">{String(preview.currentTitle ?? "")}</s> → <b>{String(preview.newTitle)}</b></p>
        ) : null}
        <p className="m-0 whitespace-pre-wrap font-medium leading-relaxed">{String(preview.description ?? "")}</p>
        <ul className="m-0 list-disc pl-5 font-semibold">{((preview.outcomes as string[]) ?? []).map((o) => <li key={o}>{o}</li>)}</ul>
      </>
    );
  }
  if (type === "video.add_questions") return <VideoQuestionsPreview preview={preview} />;
  if (type === "quiz.write") return <QuizDraftPreview preview={preview} />;
  if (type === "lab.write") return <LabDraftPreview preview={preview} />;
  if (type === "course.add_outline") {
    const sections = (preview.sections as { title: string; lessons: string[] }[]) ?? [];
    return (
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">
        {sections.map((s, i) => (
          <li key={i}><b className="font-extrabold">{s.title}</b><small className="block text-xs font-semibold text-fg-muted">{s.lessons.join(" · ")}</small></li>
        ))}
        <small className="text-xs font-semibold text-fg-subtle">{t("instructor.lessonCount", { count: Number(preview.lessonCount ?? 0) })}</small>
      </ol>
    );
  }
  if (SUBTITLE_ACTIONS.has(type)) {
    const lessons = (preview.lessons as string[]) ?? [];
    const languages = type === "subtitle.generate"
      ? (preview.language === "auto" ? t("instructor.languageAuto") : String(preview.language ?? ""))
      : ((preview.languages as string[]) ?? []).join(", ");
    return (
      <>
        <ul className="m-0 flex list-disc flex-col gap-0.5 pl-5 font-semibold">
          {lessons.slice(0, 8).map((title, i) => <li key={i}>{title}</li>)}
          {lessons.length > 8 ? <li className="list-none text-xs text-fg-muted">{t("instructor.moreLessons", { count: lessons.length - 8 })}</li> : null}
        </ul>
        <small className="text-xs font-semibold text-fg-muted">{t(`instructor.subtitleLanguages.${type}`, { languages })}</small>
        <small className="text-xs font-semibold leading-snug text-fg-subtle">{t("instructor.subtitleReviewNote")}</small>
      </>
    );
  }
  const options = (preview.options as Option[]) ?? [];
  return (
    <>
      <b className="font-extrabold leading-snug">{String(preview.questionText ?? "")}</b>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {options.map((o, i) => (
          <li key={i} className={cn("rounded-lg px-2 py-1 font-semibold", o.isCorrect ? "bg-ok-subtle text-ok-strong" : "bg-surface")}>{o.optionText}</li>
        ))}
      </ul>
      <small className="text-xs font-semibold leading-snug text-fg-muted">{t("instructor.explanation")}: {String(preview.explanation ?? "")}</small>
    </>
  );
}

const field = "w-full resize-y rounded-lg border-0 bg-surface p-2 text-[13px] font-medium shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]";

function EditFields({ type, payload, onChange }: { type: string; payload: Record<string, unknown>; onChange: (p: Record<string, unknown>) => void }) {
  const { t } = useTranslation("assistant");
  if (type === "course.update_summary") {
    const outcomes = (payload.outcomes as string[]) ?? [];
    return (
      <>
        {typeof payload.newTitle === "string" ? (
          <label className="text-xs font-bold text-fg-subtle">{t("instructor.courseName")}
            <input value={payload.newTitle} maxLength={255} onChange={(e) => onChange({ ...payload, newTitle: e.target.value })} className={field} />
          </label>
        ) : null}
        <label className="text-xs font-bold text-fg-subtle">{t("instructor.description")}
          <textarea rows={5} value={String(payload.description ?? "")} onChange={(e) => onChange({ ...payload, description: e.target.value })} className={field} />
        </label>
        {outcomes.map((o, i) => (
          <input key={i} value={o} maxLength={120} aria-label={t("instructor.outcome", { n: i + 1 })}
            onChange={(e) => onChange({ ...payload, outcomes: outcomes.map((x, k) => (k === i ? e.target.value : x)) })} className={field} />
        ))}
      </>
    );
  }
  if (type === "video.add_questions") return <VideoQuestionsFields payload={payload} onChange={onChange} />;
  if (type === "quiz.write") return <QuizDraftFields payload={payload} onChange={onChange} />;
  const options = (payload.options as Option[]) ?? [];
  return (
    <>
      <textarea rows={2} value={String(payload.questionText ?? "")} aria-label={t("instructor.question")} onChange={(e) => onChange({ ...payload, questionText: e.target.value })} className={field} />
      {options.map((o, i) => (
        <span key={i} className="flex items-center gap-2">
          <input type="checkbox" checked={o.isCorrect} aria-label={t("instructor.correct")}
            onChange={(e) => onChange({ ...payload, options: options.map((x, k) => (k === i ? { ...x, isCorrect: e.target.checked } : x)) })} />
          <input value={o.optionText} aria-label={t("instructor.option", { n: i + 1 })}
            onChange={(e) => onChange({ ...payload, options: options.map((x, k) => (k === i ? { ...x, optionText: e.target.value } : x)) })} className={field} />
        </span>
      ))}
      <textarea rows={2} value={String(payload.explanation ?? "")} aria-label={t("instructor.explanation")} onChange={(e) => onChange({ ...payload, explanation: e.target.value })} className={field} />
    </>
  );
}
