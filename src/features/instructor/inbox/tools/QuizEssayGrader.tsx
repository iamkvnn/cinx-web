import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, CircleCheck, ClipboardList, LoaderCircle, RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { QuizSessionApi } from "@/shared/api/endpoints/learning-api";
import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { studioKeys, useStudioRefresh } from "../../lib/studio-keys";
import { agoLabel, score } from "../../lib/studio-format";
import { btn, label as sectionLabel } from "../../ui/classes";
import { Avatar, Kbd } from "../../ui/StudioBits";
import { useLearnerNames } from "../inbox-data";
import { EssayScore } from "./EssayScore";
import { autoPart, isEssay, submittedAt, totalAfter, usePatchQuizSession, usePendingQuizSessions, useSessionQuestions } from "./quiz-essay-data";
import { useKeptState } from "./use-kept-state";
import { ToolHeader } from "./ToolHeader";

const NO_DRAFTS: Record<string, Scores> = {};

interface QuizEssayGraderProps {
  courseId: string;
  courseTitle: string;
  /** the quiz lesson */
  lessonId: string;
  quizTitle: string;
  /** how many attempts are waiting (the inbox group's count, or the quiz's pendingEssays): the paging stops there */
  expected?: number;
  /** "tool": Hộp việc's tool (GradeTool's grammar); "drawer": the 560px drawer of the course's Quiz page */
  layout: "tool" | "drawer";
  now: number;
  /** drawer: the attempt in the URL (?grade=), changed through onSessionChange */
  sessionId?: string | null;
  onSessionChange?: (sessionId: string | null) => void;
  /** every waiting attempt is graded (tool: the page opens the next group; drawer: it closes) */
  onFinished: () => void;
  /** drawer: × and Esc */
  onClose?: () => void;
  /** tool: the group key, so the heading takes focus when the group opens */
  focusKey?: string;
}

type Scores = Record<string, number | null>;

/**
 * The one quiz-essay grader of Hộp việc and the course's Quiz page (qe-essay, operator "Cả hai"): one learner at a
 * time, the auto-scored part summed up, the learner's answer to each essay and a 0–10 score for it (0,5 steps).
 * "Lưu & bài tiếp" (↵ outside a button, ⌘↵ anywhere) posts grade-essay and opens the next waiting attempt.
 */
export function QuizEssayGrader(props: QuizEssayGraderProps) {
  const { courseId, courseTitle, lessonId, quizTitle, expected, layout, now, sessionId, onSessionChange, onFinished, onClose, focusKey } = props;
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const queryClient = useQueryClient();
  const refresh = useStudioRefresh();
  const patch = usePatchQuizSession(lessonId);
  const sessions = usePendingQuizSessions(lessonId, expected);
  const list = sessions.data ?? [];
  const pending = list.filter((s) => s.status === "PENDING_GRADE");
  const names = useLearnerNames(courseId, list.map((s) => s.userId ?? ""));
  const [own, setOwn] = useState<string | null>(null);
  const controlled = onSessionChange !== undefined;
  const wanted = controlled ? sessionId : own;
  const current = pending.find((s) => s.id === wanted) ?? pending[0];
  const at = current ? pending.indexOf(current) : -1;
  const next = at >= 0 ? (pending[at + 1] ?? pending.find((s) => s !== current)) : undefined;
  const prev = at > 0 ? pending[at - 1] : pending.length > 1 ? pending[pending.length - 1] : undefined;
  const questions = useSessionQuestions(current?.id);
  const [drafts, setDrafts] = useKeptState("essay:drafts", NO_DRAFTS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveRef = useRef<() => void>(() => {});

  const qs = questions.data ?? [];
  const essays = qs.filter(isEssay);
  const scores: Scores = (current?.id && drafts[current.id]) || {};
  const complete = essays.length > 0 && essays.every((q) => q.questionId && typeof scores[q.questionId] === "number");
  const total = totalAfter(qs, scores);
  const auto = autoPart(qs);
  const graded = list.filter((s) => s.status === "GRADED");

  const nameOf = (s: QuizSessionResponse) => names.data?.get(s.userId ?? "")?.name || "—";
  const avatarOf = (s: QuizSessionResponse) => names.data?.get(s.userId ?? "")?.avatarUrl ?? null;
  const select = (id: string | null) => {
    setError(null);
    if (controlled) onSessionChange?.(id);
    else setOwn(id);
  };
  const setScore = (questionId: string, v: number) => {
    if (!current?.id) return;
    const id = current.id;
    setDrafts((all) => ({ ...all, [id]: { ...(all[id] ?? {}), [questionId]: v } }));
  };

  async function save() {
    if (!current?.id || !complete || saving) return;
    const id = current.id;
    setSaving(true);
    setError(null);
    try {
      const body = { scores: essays.map((q) => ({ questionId: q.questionId!, score: scores[q.questionId!] as number })) };
      const res = await QuizSessionApi.gradeEssay(id, body);
      patch(res.data?.id ? res.data : { ...current, status: "GRADED" });
      setDrafts(({ [id]: _saved, ...rest }) => rest);
      void refresh();
      void queryClient.invalidateQueries({ queryKey: studioKeys.quizzes(courseId) });
      void queryClient.invalidateQueries({ queryKey: studioKeys.quizQuestions(courseId, lessonId) });
      const following = pending.find((s, i) => i > at && s.id !== id) ?? pending.find((s) => s.id !== id);
      if (following?.id) select(following.id);
      else onFinished();
    } catch (e) {
      const apiError = toApiError(e);
      if (apiError?.code === "QUIZ_SESSION_NOT_PENDING_GRADING") setError(t("grade.errors.conflict"));
      else if (apiError?.status === 403) setError(t("courses.actions.forbidden"));
      else setError(t("grade.errors.save"));
    } finally {
      setSaving(false);
    }
  }

  // ↵ saves when focus is not on a control, ⌘↵ / Ctrl+↵ from anywhere; Esc closes the drawer
  useEffect(() => {
    saveRef.current = () => void save();
  });
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (document.querySelector("[role=dialog][aria-modal=true]")) return;
      const target = event.target as HTMLElement;
      if (event.key === "Escape" && closeRef.current && !target.closest("input, textarea, select")) {
        closeRef.current();
        return;
      }
      if (event.key !== "Enter") return;
      const onControl = Boolean(target.closest("button, a, input, textarea, select, [contenteditable=true]"));
      if (event.metaKey || event.ctrlKey || (!onControl && !event.shiftKey && !event.altKey)) {
        event.preventDefault();
        saveRef.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const when = (s: QuizSessionResponse) => agoLabel(submittedAt(s), now, t);
  const nextLabel = next ? t("grade.next", { name: nameOf(next), when: when(next) }) : undefined;
  const totalText = total === null ? "—" : score(total, lang);

  const autoLine = (extra?: string) =>
    qs.length ? (
      <div className="mb-1.5 mt-3.5 flex items-center gap-2.5 rounded-[10px] bg-canvas px-3 py-2.5 text-[12.5px] font-medium leading-snug text-fg-muted [&>svg]:size-[15px] [&>svg]:shrink-0 [&>svg]:text-ok">
        <CircleCheck aria-hidden />
        <span>
          {t("quizEssay.autoLead")} <b className="font-bold text-fg">{t("quizEssay.autoCount", { c: auto.correct, m: auto.total })}</b>
          {" · "}
          {extra ?? t("quizEssay.autoRest", { n: auto.essays })}
        </span>
      </div>
    ) : null;

  const essayBlock = (q: QuizSessionQuestionResponse, i: number, withScore: boolean) => {
    const n = qs.indexOf(q) + 1;
    return (
      <div key={q.id ?? i} className="border-b border-line py-4 last:border-b-0">
        <p className="m-0 flex items-baseline gap-2 text-[13.5px] font-bold leading-snug">
          <small className="whitespace-nowrap text-[11.5px] font-semibold text-fg-subtle">{t("course.quiz.question", { n })}</small>
          {q.questionText}
        </p>
        <div className="mt-2.5 whitespace-pre-line rounded-[10px] px-3.5 py-3 text-[13.5px] font-normal leading-relaxed shadow-[inset_0_0_0_1px_var(--color-line)]">
          {q.userAnswer?.trim() ? q.userAnswer : <span className="text-fg-subtle">—</span>}
        </div>
        {withScore && q.questionId ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[12.5px] font-semibold text-fg-muted">
            {t("quizEssay.scoreThis")}
            <span className="min-w-0 flex-1">
              <EssayScore value={scores[q.questionId] ?? null} label={t("quizEssay.scoreOf", { n })} onChange={(v) => setScore(q.questionId!, v)} />
            </span>
          </div>
        ) : null}
      </div>
    );
  };

  const saveButton = (
    <button type="button" onClick={() => void save()} disabled={saving || !complete} aria-busy={saving} className={btn("primary", "md", "h-10 flex-1")}>
      {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
      {t("grade.saveNext")}
      <Kbd className="bg-transparent text-white/85 shadow-[inset_0_0_0_1px_rgba(255,255,255,.35)]">↵</Kbd>
    </button>
  );
  const later = (
    <button type="button" onClick={() => (next?.id ? select(next.id) : layout === "drawer" ? onClose?.() : undefined)} disabled={saving} className={btn("ghost", "md", "h-10")}>
      {t("common.later")}
    </button>
  );
  const footerTail = (
    <>
      {error ? <p role="alert" className="m-0 mt-2 text-xs font-bold text-bad">{error}</p> : null}
      {nextLabel ? <small className="mt-2 block text-right text-xs font-medium text-fg-subtle">{nextLabel}</small> : null}
    </>
  );

  let body: ReactNode;
  const loading = sessions.isPending || (current && questions.isPending);
  const failed = sessions.isError || questions.isError;
  const retry = () => void (sessions.isError ? sessions.refetch() : questions.refetch());
  if (loading) {
    body = (
      <div className="grid content-start gap-3 p-5">
        <Skeleton className="h-10" />
        <Skeleton className="h-[120px] rounded-xl" />
        <Skeleton className="h-[120px] rounded-xl" />
      </div>
    );
  } else if (failed) {
    body = <StateCard tone="error" icon={<RotateCcw />} title={t("tool.loadError")} actions={<button type="button" onClick={retry} className={btn("ghost")}>{t("common.retry")}</button>} />;
  } else if (!current) {
    body = <StateCard icon={<ClipboardList />} title={t("quizEssay.none")} />;
  }

  // ── Hộp việc: GradeTool's grammar (header, learner chips, answers | score sheet) ──
  if (layout === "tool") {
    return (
      <section className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto">
        <ToolHeader
          kind="QUIZ_ESSAYS"
          title={t("quizEssay.title", { title: quizTitle })}
          subtitle={essays.length ? t("quizEssay.subtitle", { course: courseTitle, n: essays.length }) : t("tool.courseScale", { course: courseTitle })}
          focusKey={focusKey ?? lessonId}
          progress={sessions.data ? { label: t("tool.progressGrade", { done: graded.length, total: list.length, m: pending.length * 3 }), value: graded.length / Math.max(1, list.length) } : undefined}
        />
        {body ?? (
          <>
            <div role="group" aria-label={t("grade.learners")} className="flex gap-1.5 overflow-x-auto bg-surface px-[22px] py-2.5 shadow-[0_1px_0_var(--color-line)]">
              {list.map((s) => {
                const isCurrent = s.id === current?.id;
                const done = s.status === "GRADED";
                const final = s.quizSessionSubmission?.score;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={isCurrent}
                    disabled={done}
                    onClick={() => s.id && select(s.id)}
                    className={cn(
                      "inline-flex h-[34px] shrink-0 items-center gap-2 rounded-full pl-1 pr-3 text-[12.5px] font-bold",
                      isCurrent ? "bg-ink text-white" : done ? "bg-ok-subtle text-ok-strong" : "text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg",
                    )}
                  >
                    <Avatar src={avatarOf(s)} name={nameOf(s)} size={26} />
                    {nameOf(s)}
                    {done && typeof final === "number" ? <b className="font-extrabold">{score(final, lang)}</b> : null}
                  </button>
                );
              })}
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px] max-lg:grid-cols-1">
              <div className="min-h-0 overflow-y-auto px-[22px] pb-5 pt-1">
                {autoLine(current ? t("quizEssay.autoWhen", { when: when(current) }) : undefined)}
                {essays.map((q, i) => essayBlock(q, i, false))}
              </div>
              <aside aria-label={t("quizEssay.sheet")} className="flex min-h-0 flex-col bg-surface shadow-[-1px_0_0_var(--color-line)]">
                <small className={cn(sectionLabel, "px-[18px] pb-1.5 pt-3.5")}>{t("quizEssay.sheet")}</small>
                <div className="min-h-0 flex-1 overflow-y-auto px-[18px]">
                  {essays.map((q, i) =>
                    q.questionId ? (
                      <div key={q.id ?? i} className="border-b border-line py-3">
                        <b className="mb-2 block truncate text-[13px] font-semibold" title={q.questionText}>
                          {`${t("course.quiz.question", { n: qs.indexOf(q) + 1 })} · ${q.questionText ?? ""}`}
                        </b>
                        <EssayScore stacked value={scores[q.questionId] ?? null} label={t("quizEssay.scoreOf", { n: qs.indexOf(q) + 1 })} onChange={(v) => setScore(q.questionId!, v)} />
                      </div>
                    ) : null,
                  )}
                </div>
                <div className="bg-canvas px-[18px] py-3.5 shadow-[0_-1px_0_var(--color-line)]">
                  <div className="mb-2.5 flex items-baseline justify-between rounded-xl bg-surface px-3.5 py-3 text-[12.5px] font-medium leading-snug text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)]">
                    <span>
                      {t("quizEssay.totalTool")}
                      <small className="block text-fg-subtle">{t("quizEssay.totalHint")}</small>
                    </span>
                    <span><b className="text-2xl font-extrabold tabular-nums text-ink">{totalText}</b> {t("quizEssay.outOf")}</span>
                  </div>
                  <div className="flex gap-2">{later}{saveButton}</div>
                  {footerTail}
                </div>
              </aside>
            </div>
          </>
        )}
      </section>
    );
  }

  // ── the course's Quiz page: a 560px drawer, one attempt at a time ──
  const position = current ? pending.indexOf(current) + 1 : 0;
  const icon = "grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg disabled:opacity-40 disabled:hover:bg-transparent [&_svg]:size-[18px]";
  return (
    <aside
      aria-label={t("quizEssay.drawerLabel")}
      className="fixed bottom-0 right-0 top-(--studio-header) z-30 flex w-[560px] max-w-full flex-col bg-surface font-learn shadow-[-1px_0_0_var(--color-line),-16px_0_40px_rgba(20,19,43,.08)]"
    >
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        {current ? <Avatar src={avatarOf(current)} name={nameOf(current)} size={40} /> : null}
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15.5px] font-semibold">{current ? t("quizEssay.heading", { name: nameOf(current), quiz: quizTitle }) : quizTitle}</b>
          {current ? <small className="text-[12.5px] font-normal text-fg-subtle">{t("quizEssay.position", { when: when(current), i: position, n: pending.length })}</small> : null}
        </span>
        <button type="button" onClick={() => prev?.id && select(prev.id)} disabled={!prev} aria-label={t("quizEssay.prev")} title={t("quizEssay.prev")} className={icon}><ChevronLeft aria-hidden /></button>
        <button type="button" onClick={() => next?.id && select(next.id)} disabled={!next} aria-label={t("quizEssay.next")} title={t("quizEssay.next")} className={icon}><ChevronRight aria-hidden /></button>
        <button type="button" onClick={onClose} aria-label={t("common.close")} title={t("common.close")} className={icon}><X aria-hidden /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-1">
        {body ?? (
          <>
            {autoLine()}
            {essays.map((q, i) => essayBlock(q, i, true))}
          </>
        )}
      </div>
      {current && !body ? (
        <div className="border-t border-line bg-canvas px-5 pb-4 pt-3">
          <div className="mb-2.5 flex items-baseline gap-2 text-[12.5px] font-medium text-fg-muted">
            {t("quizEssay.totalDrawer")}
            <span className="flex-1" />
            <b className="text-[22px] font-extrabold leading-none tabular-nums text-ink">{totalText}</b>
            <span>{t("quizEssay.outOf")}</span>
          </div>
          <div className="flex gap-2">{later}{saveButton}</div>
          {footerTail}
        </div>
      ) : null}
    </aside>
  );
}
