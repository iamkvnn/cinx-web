import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock, Flag, ListChecks, Loader2, Play, RefreshCw, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  chooseQuizAnswerAction,
  createQuizSessionAction,
  getQuizSessionQuestionsAction,
  getQuizSessionsAction,
  submitQuizSessionAction,
} from "@/features/learning/api/learning";
import { clock } from "@/features/catalog/components/course/course-model";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import type { QuizLessonResponse } from "@/shared/types/course";
import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types/learning";
import { Button } from "@/shared/ui/Button";
import { AiAssistedChip } from "@/shared/ui/learn/AiAssistedChip";
import { emitOwlCue } from "@/shared/ui/learn/owl-bus";
import { track } from "@/shared/analytics";
import { QuizQuestion } from "./QuizQuestion";
import { QuizReview } from "./QuizReview";
import { decodeAnswer, encodeAnswer, isAnswered, PASS_SCORE, questionKey, SUBMITTED, utcMillis, type QuizAnswer } from "./quiz-answers";
import { localeOf } from "@/shared/i18n";

interface QuizLessonProps {
  courseId: string;
  lessonId: string;
  title: string;
  courseTitle: string;
  quiz: QuizLessonResponse | null;
  /** After a submit: progress and locks change (a submitted quiz counts as done). */
  onSubmitted: () => void;
  onAskTutor: (text: string) => void;
  onNext?: () => void;
  nextTitle?: string;
}

type View = "intro" | "run" | "result" | "review";
const box = "rounded-[22px] bg-surface shadow-[0_1px_2px_rgba(20,19,43,.05),0_0_0_1px_var(--color-line)]";

/** Quiz: start card with attempts, one question at a time with a timer, the result, and review (logic ported from LearningQuizLesson). */
export function QuizLesson({ courseId, lessonId, title, courseTitle, quiz, onSubmitted, onAskTutor, onNext, nextTitle }: QuizLessonProps) {
  const { t, i18n } = useTranslation("player");
  const [view, setView] = useState<View>("intro");
  const [sessions, setSessions] = useState<QuizSessionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<QuizSessionResponse>();
  const [questions, setQuestions] = useState<QuizSessionQuestionResponse[]>([]);
  const [answers, setAnswers] = useState<Record<string, QuizAnswer>>({});
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [saves, setSaves] = useState<Record<string, "saving" | "saved" | "error">>({});
  // the latest write per question: an older answer's reply must not overwrite its state
  const saveSeq = useRef<Record<string, number>>({});
  const confirm = useConfirmStore((s) => s.confirm);
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [review, setReview] = useState<{ session: QuizSessionResponse; questions: QuizSessionQuestionResponse[] }>();
  const submitRef = useRef<() => void>(() => undefined);

  const submitted = sessions.filter((s) => SUBMITTED.includes(s.status));
  const maxAttempt = quiz?.maxAttempt ?? 0;
  const attemptsLeft = maxAttempt > 0 ? Math.max(0, maxAttempt - submitted.length) : null;
  const canStart = attemptsLeft === null || attemptsLeft > 0;
  const count = quiz?.numberOfQuestionPerQuizSession || questions.length;
  const date = (iso?: string) => (iso ? new Date(utcMillis(iso)).toLocaleDateString(localeOf(i18n.language)) : "");

  const open = useCallback(async (next: QuizSessionResponse) => {
    if (!next.id) return false;
    const res = await getQuizSessionQuestionsAction(next.id);
    if (!res.success) { setMessage(t("quiz.failed")); return false; }
    const list = res.data ?? [];
    setSession(next);
    setQuestions(list);
    setAnswers(Object.fromEntries(list.map((q) => [questionKey(q), decodeAnswer(q, q.userAnswer)])));
    setAt(0);
    setFlags(new Set());
    setSaves(Object.fromEntries(list.filter((q) => q.userAnswer).map((q) => [questionKey(q), "saved" as const])));
    setView("run");
    return true;
  }, [t]);

  // attempts, and resume an attempt still running
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setView("intro");
    getQuizSessionsAction(lessonId).then(async (res) => {
      if (cancelled || !res.success) return;
      const list = res.data ?? [];
      setSessions(list);
      const running = list.find((s) => s.status === "IN_PROGRESS" && (!quiz?.duration || !s.endTime || utcMillis(s.endTime) > Date.now()));
      if (running && (await open(running))) setMessage(t("quiz.resumed"));
    }).catch(() => undefined).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [lessonId, quiz?.duration, open, t]);

  async function start() {
    setBusy(true);
    setMessage(undefined);
    const res = await createQuizSessionAction(courseId, lessonId);
    if (res.success && res.data?.id) await open(res.data);
    else {
      // an attempt already running: open it
      const again = await getQuizSessionsAction(lessonId);
      const running = again.success ? again.data?.find((s) => s.status === "IN_PROGRESS") : undefined;
      if (!running || !(await open(running))) setMessage(t("quiz.failed"));
    }
    setBusy(false);
  }

  function setAnswer(q: QuizSessionQuestionResponse, value: QuizAnswer) {
    const key = questionKey(q);
    setAnswers((current) => ({ ...current, [key]: value }));
    void save(q, value);
  }

  async function save(q: QuizSessionQuestionResponse, value: QuizAnswer) {
    if (!session?.id) return;
    const key = questionKey(q);
    const seq = (saveSeq.current[key] ?? 0) + 1;
    saveSeq.current[key] = seq;
    setSaves((current) => ({ ...current, [key]: "saving" }));
    const res = await chooseQuizAnswerAction(session.id, { questionId: key, userAnswer: encodeAnswer(q, value) });
    if (saveSeq.current[key] === seq) setSaves((current) => ({ ...current, [key]: res.success ? "saved" : "error" }));
  }

  const submit = useCallback(async () => {
    if (!session?.id || busy) return;
    setBusy(true);
    const res = await submitQuizSessionAction(session.id, {
      answers: questions
        .map((q) => ({ key: questionKey(q), q }))
        .filter(({ key }) => isAnswered(answers[key]))
        .map(({ key, q }) => ({ questionId: key, userAnswer: encodeAnswer(q, answers[key]) })),
    });
    setBusy(false);
    if (!res.success) { setMessage(t("quiz.submitFailed")); return; }
    if (res.data) { setSession(res.data); setSessions((current) => [res.data!, ...current.filter((s) => s.id !== res.data!.id)]); }
    setView("result");
    track("learning_action_completed", { action: "quiz_submitted", courseId, lessonId });
    const score = res.data?.quizSessionSubmission?.score;
    if (typeof score === "number") emitOwlCue(score >= PASS_SCORE ? "praise" : "cheer", "quiz");
    // the old player also called "mark complete" here, which the backend refuses for quizzes; submitting is enough
    onSubmitted();
  }, [session, busy, questions, answers, onSubmitted, t, courseId, lessonId]);

  useEffect(() => { submitRef.current = () => void submit(); }, [submit]);

  // by hand only: time running out submits without asking
  async function confirmSubmit(blank: number) {
    if (blank && !(await confirm({ title: t("quiz.blankTitle"), message: t("quiz.blankText", { n: blank }), confirmText: t("quiz.submit"), cancelText: t("quiz.blankBack"), type: "warning" }))) return;
    submitRef.current();
  }

  // countdown; at zero the attempt submits itself
  useEffect(() => {
    if (view !== "run" || !quiz?.duration || !session?.startTime) return;
    const deadline = session.endTime ? utcMillis(session.endTime) : utcMillis(session.startTime) + quiz.duration * 60_000;
    const tick = () => {
      const s = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s <= 0) {
        useConfirmStore.getState().onCancel();
        submitRef.current();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [view, quiz?.duration, session?.startTime, session?.endTime]);

  async function openReview(target: QuizSessionResponse) {
    if (!target.id) return;
    const res = await getQuizSessionQuestionsAction(target.id);
    if (!res.success) { setMessage(t("quiz.failed")); return; }
    setReview({ session: target, questions: res.data ?? [] });
    setView("review");
  }

  if (view === "review" && review) {
    return <QuizReview session={review.session} questions={review.questions} title={title} onExit={() => setView(session && SUBMITTED.includes(session.status) ? "result" : "intro")} />;
  }

  if (view === "run") {
    const q = questions[at];
    const answeredCount = questions.filter((x) => isAnswered(answers[questionKey(x)])).length;
    if (!q) return null;
    const key = questionKey(q);
    return (
      <section className={cn(box, "flex flex-col gap-3.5 px-6 py-5")}>
        <div className="flex items-center gap-3.5">
          <b className="text-[15px] font-extrabold">{t("quiz.question", { k: at + 1, n: questions.length })}</b>
          <div className="flex flex-1 gap-[5px]" aria-hidden>
            {questions.map((x, i) => {
              const k = questionKey(x);
              return (
                <button key={k} type="button" tabIndex={-1} onClick={() => setAt(i)}
                  className={cn("h-2 flex-1 rounded-lg",
                    i === at ? "bg-brand" : flags.has(k) ? "bg-amber-300" : isAnswered(answers[k]) ? "bg-brand-subtle shadow-[inset_0_0_0_1.5px_var(--color-brand)]" : "bg-soft")} />
              );
            })}
          </div>
          {quiz?.duration ? (
            <span aria-label={t("quiz.timer")} className={cn("inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-sm font-extrabold tabular-nums", left < 60 ? "bg-bad text-white" : "bg-ink text-white")}>
              <Clock aria-hidden className="size-[15px] text-pop" />{clock(left)}
            </span>
          ) : null}
        </div>
        {q.aiAssisted ? <AiAssistedChip className="self-start" /> : null}
        <h2 className="m-0 text-[19px] font-extrabold leading-snug">{q.questionText}</h2>
        <QuizQuestion question={q} value={answers[key]} onChange={(v) => setAnswer(q, v)} />
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" disabled={at === 0} onClick={() => setAt(at - 1)} className="inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-surface px-3.5 text-sm font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] disabled:opacity-50">
            <ChevronLeft aria-hidden className="size-4" />{t("quiz.prevQ")}
          </button>
          <span role="status" className="inline-flex items-center gap-1 text-xs font-bold">
            {saves[key] === "saved" ? <span className="inline-flex items-center gap-1 text-ok-strong"><Check aria-hidden className="size-3.5" />{t("quiz.saved")}</span> : null}
            {saves[key] === "saving" ? <span className="text-fg-subtle">{t("quiz.saving")}</span> : null}
            {saves[key] === "error" ? (
              <>
                <span className="text-bad-strong">{t("quiz.saveFailed")}</span>
                <Button variant="link" size="sm" onClick={() => void save(q, answers[key])}>{t("quiz.resave")}</Button>
              </>
            ) : null}
          </span>
          <span className="flex-1" />
          <button type="button" aria-pressed={flags.has(key)} onClick={() => setFlags((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; })}
            className={cn("inline-flex h-11 items-center gap-1.5 rounded-[14px] px-3.5 text-sm font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]", flags.has(key) ? "bg-amber-50 text-warn-strong" : "bg-surface")}>
            <Flag aria-hidden className="size-4" />{flags.has(key) ? t("quiz.unflag") : t("quiz.flag")}
          </button>
          {at < questions.length - 1 ? (
            <button type="button" onClick={() => setAt(at + 1)} className="tactile inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
              {t("quiz.nextQ")}<ChevronRight aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="flex items-center justify-between border-t border-line pt-3 text-[13px] font-semibold text-fg-subtle">
          <span>{t("quiz.answered", { a: answeredCount, n: questions.length, f: flags.size })}</span>
          <button type="button" disabled={busy} onClick={() => void confirmSubmit(questions.length - answeredCount)}
            className={cn("inline-flex h-10 items-center gap-2 rounded-[14px] px-4 text-[13.5px] font-extrabold disabled:opacity-60", at === questions.length - 1 ? "tactile bg-brand text-on-brand" : "bg-surface text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]")}>
            {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}{t("quiz.submit")}
          </button>
        </div>
        {message ? <p role="status" className="m-0 text-sm font-semibold text-brand">{message}</p> : null}
      </section>
    );
  }

  if (view === "result" && session) {
    const result = session.quizSessionSubmission;
    const score = result?.score;
    const pending = session.status === "PENDING_GRADE";
    const passed = typeof score === "number" && score >= PASS_SCORE;
    const correct = result?.totalCorrectAnswers ?? 0;
    const total = questions.length || count;
    const wrong = Math.max(0, total - correct);
    const leftAfter = maxAttempt > 0 ? Math.max(0, maxAttempt - submitted.length) : null;
    const headline = pending ? t("quiz.resultPending")
      : passed ? t("quiz.resultPassed", { title })
      : leftAfter === null ? t("quiz.resultFailedUnlimited")
      : leftAfter > 0 ? t("quiz.resultFailed", { n: leftAfter }) : t("quiz.resultFailedNoLeft");
    return (
      <section className={cn(box, "flex flex-col items-center gap-3 px-7 py-8 text-center")}>
        <span className={cn("grid size-[110px] place-content-center rounded-full text-lg font-extrabold",
          passed ? "bg-pop text-on-pop shadow-[0_6px_0_var(--color-pop-depth),0_0_0_10px_var(--color-pop-subtle)]" : pending ? "bg-amber-100 text-warn-strong" : "bg-bad-subtle text-bad")}>
          <b className="text-[44px] leading-none">{typeof score === "number" ? score.toFixed(score % 1 ? 1 : 0) : "–"}</b>/10
        </span>
        <h2 className="m-0 text-2xl font-extrabold">{headline}</h2>
        {!pending ? <p className="m-0 max-w-[520px] text-[14.5px] font-medium text-fg-muted">{t("quiz.resultText", { c: correct, n: total })}</p> : null}
        <div className="grid w-full max-w-[560px] grid-cols-4 gap-2.5 max-md:grid-cols-2">
          <Fact value={String(correct)} label={t("quiz.right")} />
          <Fact value={String(wrong)} label={t("quiz.wrong")} />
          <Fact value={session.startTime && result?.submissionTime ? clock((utcMillis(result.submissionTime) - utcMillis(session.startTime)) / 1000) : "–"} label={t("quiz.time")} />
          <Fact value={leftAfter === null ? t("quiz.unlimited") : String(leftAfter)} label={t("quiz.attemptsLeft")} />
        </div>
        <div className="mt-1.5 flex flex-wrap justify-center gap-2.5">
          {session.isReviewAllowed ? (
            <button type="button" onClick={() => void openReview(session)} className="inline-flex h-11 items-center rounded-[14px] bg-surface px-4 text-sm font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">{t("quiz.reviewAnswers")}</button>
          ) : null}
          {wrong > 0 && !pending ? (
            <button type="button" onClick={() => onAskTutor(t("quiz.askTutorText", { title, course: courseTitle }))} className="inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-surface px-4 text-sm font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
              <Sparkles aria-hidden className="size-4 text-pop" />{t("quiz.askTutor", { n: wrong })}
            </button>
          ) : null}
          {!passed && !pending && (leftAfter === null || leftAfter > 0) ? (
            <button type="button" onClick={() => void start()} disabled={busy} className="inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-surface px-4 text-sm font-bold shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
              <RefreshCw aria-hidden className="size-4" />{t("quiz.retry")}
            </button>
          ) : null}
          {onNext && nextTitle ? (
            <button type="button" onClick={onNext} className="tactile inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-brand px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover">
              {t("head.next")}: {nextTitle}<ChevronRight aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  // intro
  const nextAttempt = submitted.length + 1;
  return (
    <section className={cn(box, "flex flex-col items-center gap-3 px-7 py-8 text-center")}>
      <span className="grid size-14 place-items-center rounded-[18px] bg-brand-subtle text-brand"><ListChecks aria-hidden className="size-[26px]" /></span>
      <h2 className="m-0 text-2xl font-extrabold">{submitted.length ? t("quiz.ready", { n: nextAttempt }) : t("quiz.readyFirst")}</h2>
      <p className="m-0 max-w-[520px] text-[14.5px] font-medium text-fg-muted">{t("quiz.intro")}</p>
      <div className="grid w-full max-w-[560px] grid-cols-4 gap-2.5 max-md:grid-cols-2">
        <Fact value={String(count || "–")} label={t("quiz.questions")} />
        <Fact value={quiz?.duration ? `${quiz.duration}′` : t("quiz.selfPaced")} label={t("quiz.time")} />
        <Fact value="5/10" label={t("quiz.toPass")} />
        <Fact value={attemptsLeft === null ? t("quiz.unlimited") : `${attemptsLeft}/${maxAttempt}`} label={t("quiz.attemptsLeft")} />
      </div>
      {submitted.length ? (
        <div className="w-full max-w-[560px] text-left">
          <b className="text-[13px] font-extrabold tracking-[.03em] text-fg-subtle">{t("quiz.history")}</b>
          {submitted.map((s, i) => {
            const score = s.quizSessionSubmission?.score;
            const passed = typeof score === "number" && score >= PASS_SCORE;
            return (
              <div key={s.id} className="mt-2 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-bold shadow-[0_0_0_1px_var(--color-line)]">
                <span>{t("quiz.attempt", { n: submitted.length - i, date: date(s.endTime || s.startTime) })}</span>
                <em className={cn("not-italic", s.status === "PENDING_GRADE" ? "text-warn-strong" : passed ? "text-ok-strong" : "text-bad")}>
                  {s.status === "PENDING_GRADE" ? t("quiz.pendingGrade") : passed ? t("quiz.passed", { s: score!.toFixed(1) }) : t("quiz.notPassed", { s: (score ?? 0).toFixed(1) })}
                </em>
                {s.isReviewAllowed ? <button type="button" onClick={() => void openReview(s)} className="ml-auto font-extrabold text-brand hover:underline">{t("quiz.review")}</button> : null}
              </div>
            );
          })}
        </div>
      ) : null}
      <button type="button" onClick={() => void start()} disabled={busy || loading || !canStart}
        className="tactile mt-1 inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-[22px] text-[15px] font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Play aria-hidden className="size-4" />}
        {canStart ? t("quiz.start", { n: nextAttempt }) : t("quiz.noAttempts")}
      </button>
      <span className="text-xs font-semibold text-fg-subtle">{t("quiz.hint")}</span>
      {message ? <p role="status" className="m-0 text-sm font-semibold text-brand">{message}</p> : null}
    </section>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <span className="rounded-[14px] bg-canvas p-3 text-xs font-semibold text-fg-subtle">
      <b className="mb-1 block text-[22px] font-extrabold leading-none text-fg">{value}</b>{label}
    </span>
  );
}
