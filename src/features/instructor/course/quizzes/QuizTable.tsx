import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ClipboardCheck, Clock3, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { QuizLessonApi } from "@/shared/api/endpoints/course-api";
import { QuizSessionApi } from "@/shared/api/endpoints/learning-api";
import type { QuizSummary } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { usePendingQuizSessions } from "../../inbox/tools/quiz-essay-data";
import { studioKeys } from "../../lib/studio-keys";
import { integer, score } from "../../lib/studio-format";
import { btn } from "../../ui/classes";
import { PendingEssays } from "./PendingEssays";

export const QUIZ_COLS = "grid grid-cols-[minmax(0,1.8fr)_90px_90px_110px_150px_32px] items-center gap-[18px] px-2 [&>*:nth-child(n+2):nth-child(-n+5)]:text-right";

interface QuizTableProps {
  courseId: string;
  quizzes: QuizSummary[];
  /** the lessonId of the expanded quiz */
  open: string | null;
  onToggle: (lessonId: string) => void;
  /** the attempt open in the grader drawer (?grade=) */
  grading: string | null;
  /** opens the grader drawer on one attempt of a quiz */
  onGrade: (lessonId: string, sessionId: string) => void;
  now: number;
}

/**
 * One row per quiz (kz-course ?quiz); the open row lists its essays waiting to be graded (qe-essay QA), then the
 * correct-answer rate of every question.
 */
export function QuizTable({ courseId, quizzes, open, onToggle, grading, onGrade, now }: QuizTableProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const dash = <span className="text-fg-subtle">—</span>;

  return (
    <div className="overflow-x-auto">
      <div role="table" aria-label={t("course.quiz.title")} className="min-w-[760px]">
        <div role="row" className={cn(QUIZ_COLS, "h-[42px] border-b border-line text-[12.5px] font-semibold text-fg-muted")}>
          <span role="columnheader">{t("course.quiz.col.quiz")}</span>
          <span role="columnheader">{t("course.quiz.col.questions")}</span>
          <span role="columnheader">{t("course.quiz.col.attempts")}</span>
          <span role="columnheader">{t("course.quiz.col.score")}</span>
          <span role="columnheader">{t("course.quiz.col.pass")}</span>
          <span role="columnheader" />
        </div>
        {quizzes.map((q) => {
          const expanded = open === q.lessonId;
          const panelId = `quiz-${q.lessonId}`;
          return (
            <Fragment key={q.lessonId}>
              <div
                role="row"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onToggle(q.lessonId);
                    }
                  }}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button, a")) return;
                  onToggle(q.lessonId);
                }}
                className={cn(QUIZ_COLS, "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand min-h-14 cursor-pointer border-b border-line text-[13px] font-normal tabular-nums", expanded ? "bg-brand-subtle/45" : "hover:bg-canvas/70")}
              >
                <span role="cell" className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                  <b className="truncate font-medium">{q.title}</b>
                  {q.pendingEssays ? (
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-fg [&_svg]:size-4 [&_svg]:text-warn">
                      <Clock3 aria-hidden />
                      {t("course.quiz.essays", { n: q.pendingEssays, count: q.pendingEssays })}
                    </span>
                  ) : null}
                </span>
                <span role="cell">{integer(q.questionCount, lang)}</span>
                <span role="cell">{integer(q.attempts, lang)}</span>
                <span role="cell">{q.averageScore !== null ? score(q.averageScore, lang) : dash}</span>
                <span role="cell">{q.passRate !== null ? `${integer(q.passRate, lang)}%` : dash}</span>
                <span role="cell">
                  <button
                    type="button"
                    onClick={() => onToggle(q.lessonId)}
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    aria-label={t("course.quiz.toggle", { title: q.title })}
                    className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-fg [&_svg]:size-4"
                  >
                    <ChevronDown aria-hidden className={cn("transition-transform", expanded && "rotate-180")} />
                  </button>
                </span>
              </div>
              {expanded ? <QuizAccuracy id={panelId} courseId={courseId} quiz={q} grading={grading} onGrade={(sessionId) => onGrade(q.lessonId, sessionId)} now={now} /> : null}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

const LINE = "grid h-[42px] grid-cols-[minmax(0,1fr)_minmax(80px,240px)_56px] items-center gap-3.5 border-t border-line text-[13px] first:border-t-0";

/** Per-question accuracy from the built analytics, with the question texts of the quiz (essays read "tự luận"). */
function QuizAccuracy({ id, courseId, quiz, grading, onGrade, now }: { id: string; courseId: string; quiz: QuizSummary; grading: string | null; onGrade: (sessionId: string) => void; now: number }) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const essays = usePendingQuizSessions(quiz.lessonId, quiz.pendingEssays, quiz.pendingEssays > 0);
  const firstPending = essays.data?.find((s) => s.status === "PENDING_GRADE")?.id;
  const data = useQuery({
    queryKey: studioKeys.quizQuestions(courseId, quiz.lessonId),
    queryFn: async () => {
      const [analytics, lesson] = await Promise.all([
        QuizSessionApi.getQuizAnalytics(courseId, quiz.lessonId),
        QuizLessonApi.getQuizByLessonId(courseId, quiz.lessonId).catch(() => null),
      ]);
      return { analytics: analytics.data ?? [], questions: lesson?.data?.questions ?? [] };
    },
    staleTime: 60_000,
    retry: false,
  });

  const byId = new Map((data.data?.analytics ?? []).map((a) => [a.questionId, a]));
  const questions = data.data?.questions ?? [];
  // the quiz's own order when its questions loaded, else the analytics order
  const lines = questions.length
    ? questions.map((q, i) => ({ key: q.id ?? String(i), text: q.questionText ?? "", essay: q.questionType === "ESSAY", stat: q.id ? byId.get(q.id) : undefined }))
    : (data.data?.analytics ?? []).map((a, i) => ({ key: a.questionId ?? String(i), text: "", essay: false, stat: a }));
  const attempted = (data.data?.analytics ?? []).some((a) => (a.totalAttempts ?? 0) > 0);

  return (
    <div id={id} role="region" aria-label={t("course.quiz.accuracy")} className="border-b border-line px-2 pb-3.5 pt-1.5">
      <PendingEssays courseId={courseId} quiz={quiz} current={grading} onOpen={onGrade} now={now} />
      <div className="flex items-center gap-2.5 pb-2.5 pt-2 text-[12.5px] font-medium text-fg-subtle">
        {t("course.quiz.accuracy")}
        <span className="flex-1" />
        {quiz.pendingEssays > 0 && firstPending ? (
          <button type="button" onClick={() => onGrade(firstPending)} className={btn("ghost", "sm")}>
            <ClipboardCheck aria-hidden />
            {t("course.quiz.grade", { n: quiz.pendingEssays, count: quiz.pendingEssays })}
          </button>
        ) : null}
      </div>
      {data.isPending ? (
        <div className="grid gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-7" />)}</div>
      ) : data.isError ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2.5 text-[13px] font-semibold text-fg-muted">
          {t("course.quiz.rowError")}
          <button type="button" onClick={() => void data.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </p>
      ) : !attempted && !lines.some((l) => l.essay) ? (
        <p className="m-0 text-[13px] font-normal text-fg-subtle">{t("course.quiz.noAttempt")}</p>
      ) : (
        <ol className="m-0 list-none p-0">
          {lines.map((line, i) => {
            const total = line.stat?.totalAttempts ?? 0;
            const pct = total ? ((line.stat?.correctAttempts ?? 0) / total) * 100 : null;
            const low = pct !== null && pct < 50;
            const label = line.text ? `${t("course.quiz.question", { n: i + 1 })} · ${line.text}` : t("course.quiz.question", { n: i + 1 });
            return (
              <li key={line.key} className={LINE}>
                <span className="truncate" title={label}>{label}</span>
                <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-soft">
                  {!line.essay && pct !== null ? <span className={cn("block h-full rounded-full", low ? "bg-bad" : "bg-brand/40")} style={{ width: `${pct}%` }} /> : null}
                </span>
                <span className={cn("text-right tabular-nums", low && "font-semibold text-bad")}>
                  {line.essay ? <span className="font-normal text-fg-subtle">{t("course.quiz.essay")}</span> : pct !== null ? `${integer(pct, lang)}%` : <span className="text-fg-subtle">—</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
