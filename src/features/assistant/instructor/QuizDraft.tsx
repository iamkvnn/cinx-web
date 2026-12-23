import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import type { CreateQuizOptionRequest, CreateQuizQuestionRequest } from "@/shared/types";

const field = "w-full rounded-lg border-0 bg-surface p-2 text-sm font-medium ring-1 ring-inset ring-line-strong";
const iconButton = "grid size-8 shrink-0 place-items-center rounded-lg text-fg-muted hover:bg-soft disabled:opacity-40";

const ordered = (options: CreateQuizOptionRequest[] = []) => [...options].sort((a, b) => (a.optionOrder ?? 0) - (b.optionOrder ?? 0));
const choice = (q: CreateQuizQuestionRequest) => q.questionType === "SINGLE_CHOICE" || q.questionType === "MULTI_CHOICE";

/** The proposed quiz questions with their answers, and where they will go. */
export function QuizDraftPreview({ preview }: { preview: Record<string, unknown> }) {
  const { t } = useTranslation("assistant");
  const questions = (preview.questions as CreateQuizQuestionRequest[] | undefined) ?? [];
  const title = String(preview.lessonTitle ?? "");
  return (
    <>
      <b className="font-extrabold leading-snug">{t(preview.newLesson ? "instructor.quizNew" : "instructor.quizExisting", { title })}</b>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {questions.map((q, i) => (
          <li key={i} className="flex flex-col gap-1">
            <small className="text-xs font-bold text-fg-subtle">{t("instructor.quizNumber", { n: i + 1 })} · {t(`instructor.quizType.${q.questionType}`)}</small>
            <span className="font-bold leading-snug">{q.questionText}</span>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {ordered(q.options).map((o, k) => (
                <li key={k} className={cn("rounded-lg px-2 py-1 font-semibold", !choice(q) || o.isCorrect ? "bg-ok-subtle text-ok-strong" : "bg-surface")}>
                  {q.questionType === "ORDERING" ? `${k + 1}. ` : null}{o.optionText}{q.questionType === "MATCHING" ? ` → ${o.matchText ?? ""}` : null}
                  {choice(q) && o.isCorrect ? <span className="sr-only"> ({t("instructor.correct")})</span> : null}
                </li>
              ))}
            </ul>
            {q.explanation ? <small className="text-xs font-semibold leading-snug text-fg-muted">{t("instructor.explanation")}: {q.explanation}</small> : null}
          </li>
        ))}
      </ol>
    </>
  );
}

/** Edit each question's wording and answers, or leave one out. */
export function QuizDraftFields({ payload, onChange }: { payload: Record<string, unknown>; onChange: (p: Record<string, unknown>) => void }) {
  const { t } = useTranslation("assistant");
  const questions = (payload.questions as CreateQuizQuestionRequest[] | undefined) ?? [];
  const put = (at: number, next: Partial<CreateQuizQuestionRequest>) =>
    onChange({ ...payload, questions: questions.map((q, i) => (i === at ? { ...q, ...next } : q)) });
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {questions.map((q, i) => {
        const options = ordered(q.options);
        const putOption = (at: number, next: Partial<CreateQuizOptionRequest>) =>
          put(i, { options: options.map((o, k) => (k === at ? { ...o, ...next } : q.questionType === "SINGLE_CHOICE" && next.isCorrect ? { ...o, isCorrect: false } : o)) });
        const move = (at: number, by: number) => {
          const next = [...options];
          [next[at], next[at + by]] = [next[at + by], next[at]];
          put(i, { options: next.map((o, k) => ({ ...o, optionOrder: k + 1 })) });
        };
        return (
          <li key={i} className="flex flex-col gap-1.5 border-t border-line pt-2 first:border-t-0 first:pt-0">
            <span className="flex items-center gap-2">
              <small className="text-xs font-bold text-fg-subtle">{t("instructor.quizNumber", { n: i + 1 })} · {t(`instructor.quizType.${q.questionType}`)}</small>
              {questions.length > 1 ? (
                <button type="button" aria-label={t("instructor.removeQuestion", { n: i + 1 })} title={t("instructor.removeQuestion", { n: i + 1 })}
                  onClick={() => onChange({ ...payload, questions: questions.filter((_, k) => k !== i) })}
                  className={cn(iconButton, "ml-auto hover:text-bad")}><Trash2 aria-hidden className="size-3.5" /></button>
              ) : null}
            </span>
            <textarea rows={2} value={q.questionText} aria-label={t("instructor.question")} onChange={(e) => put(i, { questionText: e.target.value })} className={cn(field, "resize-y")} />
            {options.map((o, k) => (
              <span key={k} className="flex items-center gap-2">
                {choice(q) ? (
                  <input type={q.questionType === "SINGLE_CHOICE" ? "radio" : "checkbox"} checked={o.isCorrect} aria-label={t("instructor.correct")}
                    onChange={(e) => putOption(k, { isCorrect: e.target.checked })} />
                ) : null}
                <input value={o.optionText} aria-label={t(q.questionType === "SHORT_TEXT" ? "instructor.quizAnswer" : "instructor.option", { n: k + 1 })}
                  onChange={(e) => putOption(k, { optionText: e.target.value })} className={field} />
                {q.questionType === "MATCHING" ? (
                  <input value={o.matchText ?? ""} aria-label={t("instructor.quizMatch", { n: k + 1 })} onChange={(e) => putOption(k, { matchText: e.target.value })} className={field} />
                ) : null}
                {q.questionType === "ORDERING" ? (
                  <>
                    <button type="button" disabled={k === 0} aria-label={t("instructor.quizMoveUp", { n: k + 1 })} onClick={() => move(k, -1)} className={iconButton}><ArrowUp aria-hidden className="size-3.5" /></button>
                    <button type="button" disabled={k === options.length - 1} aria-label={t("instructor.quizMoveDown", { n: k + 1 })} onClick={() => move(k, 1)} className={iconButton}><ArrowDown aria-hidden className="size-3.5" /></button>
                  </>
                ) : null}
              </span>
            ))}
            <textarea rows={2} value={q.explanation ?? ""} aria-label={t("instructor.explanation")} onChange={(e) => put(i, { explanation: e.target.value })} className={cn(field, "resize-y")} />
          </li>
        );
      })}
    </ol>
  );
}
