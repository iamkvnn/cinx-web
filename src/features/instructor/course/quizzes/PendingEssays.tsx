import { useQueries } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { QuizSummary } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { useLearnerNames } from "../../inbox/inbox-data";
import { autoPart, isEssay, sessionQuestionsQuery, submittedAt, usePendingQuizSessions } from "../../inbox/tools/quiz-essay-data";
import { agoLabel, hoursSince, score, waitLabel, waitShort } from "../../lib/studio-format";
import { Avatar } from "../../ui/StudioBits";

interface PendingEssaysProps {
  courseId: string;
  quiz: QuizSummary;
  /** the attempt open in the drawer */
  current: string | null;
  onOpen: (sessionId: string) => void;
  now: number;
}

const ROW = "grid min-h-[52px] w-full grid-cols-[32px_minmax(0,1fr)_150px_130px_110px] items-center gap-3.5 rounded-[10px] px-2.5 text-left text-[13px] font-normal max-md:grid-cols-[32px_minmax(0,1fr)_110px]";

/**
 * "Bài tự luận chờ chấm" under an open quiz (qe-essay QA): the waiting attempts, oldest first; a row opens the grader
 * drawer. Attempts graded in this visit stay with their score (?adone).
 */
export function PendingEssays({ courseId, quiz, current, onOpen, now }: PendingEssaysProps) {
  const { t, i18n } = useTranslation("studio");
  const lang = i18n.language;
  const sessions = usePendingQuizSessions(quiz.lessonId, quiz.pendingEssays, quiz.pendingEssays > 0);
  const list = sessions.data ?? [];
  const names = useLearnerNames(courseId, list.map((s) => s.userId ?? ""));
  const questions = useQueries({ queries: list.map((s) => ({ ...sessionQuestionsQuery(s.id ?? ""), enabled: Boolean(s.id) })) });
  const pending = list.filter((s) => s.status === "PENDING_GRADE");

  if (!list.length) return null;
  const oldest = pending[0] ? submittedAt(pending[0]) : "";

  return (
    <section aria-label={t("quizEssay.pendingTitle")} className="mb-2">
      <h4 className="m-0 mb-2.5 mt-1.5 flex flex-wrap items-baseline gap-2 text-[13px] font-semibold">
        {t("quizEssay.pendingTitle")}
        <small className="text-[12.5px] font-normal text-fg-subtle">
          {pending.length ? t("quizEssay.pendingSub", { n: pending.length, wait: waitShort(oldest, now, t) }) : t("quizEssay.allDone", { n: list.length })}
        </small>
      </h4>
      <ul className="m-0 grid list-none gap-0.5 p-0">
        {list.map((s, i) => {
          const done = s.status === "GRADED";
          const qs = questions[i]?.data;
          const auto = qs ? autoPart(qs) : null;
          const essays = qs ? qs.filter(isEssay).length : null;
          const name = names.data?.get(s.userId ?? "")?.name || "—";
          const late = hoursSince(submittedAt(s), now) >= 48;
          const final = s.quizSessionSubmission?.score;
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={done || !s.id}
                onClick={() => s.id && onOpen(s.id)}
                aria-current={current === s.id ? "true" : undefined}
                aria-label={t("quizEssay.openAttempt", { name })}
                className={cn(ROW, current === s.id ? "bg-brand-subtle/45 shadow-[inset_3px_0_0_var(--color-brand)]" : "hover:bg-canvas/70", done && "cursor-default hover:bg-transparent")}
              >
                <Avatar src={names.data?.get(s.userId ?? "")?.avatarUrl} name={name} size={32} />
                <span className="min-w-0">
                  <b className="block truncate text-[13.5px] font-medium">{name}</b>
                  <small className="block text-xs text-fg-subtle">{t("quizEssay.submitted", { when: agoLabel(submittedAt(s), now, t) })}</small>
                </span>
                <span className="text-fg-subtle tabular-nums max-md:hidden">{auto ? t("quizEssay.autoShort", { c: auto.correct, m: auto.total }) : "…"}</span>
                <span className="max-md:hidden">
                  {done ? (
                    <span className="inline-flex items-center gap-1.5 text-ok-strong [&_svg]:size-4">
                      <CircleCheck aria-hidden />
                      {typeof final === "number" ? t("grade.points", { v: score(final, lang) }) : "—"}
                    </span>
                  ) : (
                    <span className="text-fg-subtle">{essays !== null ? t("quizEssay.essaysWaiting", { n: essays }) : "…"}</span>
                  )}
                </span>
                <span className={cn("text-right text-xs", !done && late ? "text-bad" : "text-fg-subtle")}>{done ? "" : waitLabel(submittedAt(s), now, t)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
