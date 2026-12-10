import { ArrowLeft, Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { QuizSessionQuestionResponse, QuizSessionResponse } from "@/shared/types/learning";
import { AiAssistedChip } from "@/shared/ui/learn/AiAssistedChip";
import { PASS_SCORE, type MatchingAnswer } from "./quiz-answers";

interface QuizReviewProps {
  session: QuizSessionResponse;
  questions: QuizSessionQuestionResponse[];
  title: string;
  onExit: () => void;
}

const parse = (raw?: string): unknown => { if (!raw) return null; try { return JSON.parse(raw); } catch { return raw; } };
const asList = (raw?: string) => { const v = parse(raw); return Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : []; };
const asMatches = (raw?: string): MatchingAnswer => { const v = parse(raw); return Array.isArray(v) ? (v as MatchingAnswer) : []; };
const tone = (ok: boolean) => ok ? "bg-ok-subtle shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--color-ok)_45%,transparent)]" : "bg-bad-subtle shadow-[inset_0_0_0_1.5px_color-mix(in_srgb,var(--color-bad)_40%,transparent)]";

const VERDICT_TONE = { right: "bg-ok-subtle text-ok-strong", partial: "bg-warn-subtle text-warn-strong", wrong: "bg-bad-subtle text-bad" } as const;
const VERDICT_LABEL = { right: "quiz.correct", partial: "quiz.partlyCorrect", wrong: "quiz.incorrect" } as const;

/** A submitted attempt, question by question, with the learner's and the right answers (ported from QuizReviewMode). */
export function QuizReview({ session, questions, title, onExit }: QuizReviewProps) {
  const { t } = useTranslation("player");
  const score = session.quizSessionSubmission?.score;
  const passed = typeof score === "number" && score >= PASS_SCORE;

  return (
    <section className="flex flex-col gap-4 rounded-[22px] bg-surface p-6 shadow-[0_0_0_1px_var(--color-line)]">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onExit} aria-label={t("quiz.back")} className="grid size-10 min-w-10 shrink-0 place-items-center rounded-xl bg-soft text-fg-muted hover:text-fg"><ArrowLeft aria-hidden className="size-5" /></button>
        <h2 className="m-0 min-w-0 break-words text-xl font-extrabold">{t("quiz.reviewTitle", { title })}</h2>
        <span className={cn("ml-auto rounded-full px-3 py-1 text-sm font-extrabold", passed ? "bg-ok-subtle text-ok-strong" : "bg-bad-subtle text-bad")}>
          {typeof score === "number" ? (passed ? t("quiz.passed", { s: score.toFixed(1) }) : t("quiz.notPassed", { s: score.toFixed(1) })) : "–"}
        </span>
      </div>
      {questions.map((q, i) => <ReviewedQuestion key={q.id || i} question={q} number={i + 1} />)}
      <button type="button" onClick={onExit} className="self-start rounded-[14px] bg-ink px-5 py-3 text-sm font-extrabold text-white">{t("quiz.back")}</button>
    </section>
  );
}

/**
 * One answered question with the learner's and the right answer by type, and the explanation. Spaced review shows
 * its result with it too.
 *
 * @param correct overrides the badge with the server's verdict (a review); otherwise full marks are right, some credit
 * is partly right, as the backend grades it
 */
export function ReviewedQuestion({ question: q, number, correct }: { question: QuizSessionQuestionResponse; number?: number; correct?: boolean }) {
  const { t } = useTranslation("player");
  const mine = asList(q.userAnswer);
  const right = asList(q.correctAnswer);
  const score = typeof q.score === "number" ? q.score : 0;
  const verdict = correct !== undefined ? (correct ? "right" : "wrong") : score >= 1 ? "right" : score > 0 ? "partial" : "wrong";
  const options = q.options ?? [];
  return (
    <article className="rounded-2xl p-4 shadow-[0_0_0_1px_var(--color-line)]">
      {q.aiAssisted ? <AiAssistedChip className="mb-2" /> : null}
      <div className="flex items-start gap-3">
        <b className="text-[15.5px] font-extrabold leading-snug">{number ? `${number}. ` : ""}{q.questionText}</b>
        <span className={cn("ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold", VERDICT_TONE[verdict])}>{t(VERDICT_LABEL[verdict])}</span>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {(!q.questionType || q.questionType === "SINGLE_CHOICE" || q.questionType === "MULTI_CHOICE") && options.map((o) => {
          const id = o.id || "";
          const chose = mine.includes(id);
          const isRight = right.includes(id);
          return (
            <div key={id} className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold", chose || isRight ? tone(isRight) : "shadow-[inset_0_0_0_1px_var(--color-line)]")}>
              <span className="flex-1">{o.optionText}</span>
              {chose ? (isRight ? <Check aria-hidden className="size-4 text-ok-strong" /> : <X aria-hidden className="size-4 text-bad" />) : null}
            </div>
          );
        })}
        {(q.questionType === "SHORT_TEXT" || q.questionType === "ESSAY") && (
          <>
            <small className="text-xs font-extrabold text-fg-subtle">{t("quiz.yourAnswer")}</small>
            <p className="m-0 whitespace-pre-wrap rounded-xl bg-soft px-3 py-2.5 text-sm font-medium">{mine[0] || t("quiz.empty")}</p>
            {q.questionType === "SHORT_TEXT" && right[0] ? (
              <>
                <small className="text-xs font-extrabold text-ok-strong">{t("quiz.correctAnswer")}</small>
                <p className={cn("m-0 rounded-xl px-3 py-2.5 text-sm font-semibold", tone(true))}>{right[0]}</p>
              </>
            ) : null}
          </>
        )}
        {q.questionType === "ORDERING" && mine.map((id, k) => {
          const at = (x: string) => options.find((o) => (o.id || o.optionText) === x)?.optionText ?? x;
          const okPos = id === right[k];
          return (
            <div key={id} className={cn("flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold", tone(okPos))}>
              <span className="grid size-6 place-items-center rounded-full bg-surface text-xs font-extrabold">{k + 1}</span>
              <span className="flex-1">{at(id)}</span>
              {okPos ? <Check aria-hidden className="size-4 text-ok-strong" /> : <small className="text-xs font-bold text-bad">{t("quiz.correctWas", { v: at(right[k] ?? "") })}</small>}
            </div>
          );
        })}
        {q.questionType === "MATCHING" && options.filter((o) => o.side !== "RIGHT").map((o) => {
          const id = o.id || "";
          const mineMatch = asMatches(q.userAnswer).find((m) => m.optionId === id)?.matchText ?? "";
          const rightMatch = asMatches(q.correctAnswer).find((m) => m.optionId === id)?.matchText ?? "";
          return (
            <div key={id} className={cn("grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold", tone(mineMatch === rightMatch))}>
              <span>{o.optionText}</span><span aria-hidden>→</span>
              <span>{mineMatch || t("quiz.empty")}{mineMatch !== rightMatch ? <small className="block text-xs font-bold text-bad">{t("quiz.correctWas", { v: rightMatch || "–" })}</small> : null}</span>
            </div>
          );
        })}
      </div>
      {q.explanation ? (
        <p className="m-0 mt-3 rounded-xl bg-brand-subtle px-3 py-2.5 text-[13.5px] font-medium leading-relaxed text-fg">
          <b className="mr-1 font-extrabold text-brand">{t("quiz.explanation")}</b>{q.explanation}
        </p>
      ) : null}
    </article>
  );
}
