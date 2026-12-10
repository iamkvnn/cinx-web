import { ChevronRight, Clock, Plus, Repeat, Shuffle, TriangleAlert, Trophy, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { QuizLessonResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { kindOf, type QuestionDraft } from "./quiz-model";

const MODE_KEY = { HIGHEST: "highest", LATEST: "latest", AVERAGE: "average", FIRST: "first" } as const;

interface QuizOverviewProps {
  quiz: QuizLessonResponse | null;
  questions: QuestionDraft[];
  locked: boolean;
  onOpen: (question: QuestionDraft) => void;
  onAdd: () => void;
  onSettings: () => void;
}

/**
 * The quiz at a glance on the lesson page: how an attempt runs, as one line, and the questions as plain
 * rows. Everything else (answers, scoring) is edited, and read, in the workspace.
 */
export function QuizOverview({ quiz, questions, locked, onOpen, onAdd, onSettings }: QuizOverviewProps) {
  const { t } = useTranslation("studio");
  if (!questions.length) {
    return (
      <div className="grid justify-items-center gap-1.5 py-8 text-center">
        <b className="text-base font-semibold">{t("editor.quiz.empty")}</b>
        <span className="max-w-sm text-sm text-fg-muted">{t("editor.quiz.v2.emptyHint")}</span>
        {locked ? null : <button type="button" onClick={onAdd} className={btn("primary", "md", "mt-3")}><Plus aria-hidden />{t("editor.quiz.v2.first")}</button>}
      </div>
    );
  }
  const session = quiz?.numberOfQuestionPerQuizSession ?? 1;
  const tooMany = session > questions.length;
  const facts: { icon: LucideIcon; text: string; warn?: boolean }[] = [
    { icon: tooMany ? TriangleAlert : Shuffle, text: t("editor.quiz.v2.fact.session", { k: session, m: questions.length }), warn: tooMany },
    { icon: Repeat, text: quiz?.maxAttempt ? t("editor.quiz.v2.fact.attempts", { count: quiz.maxAttempt }) : t("editor.quiz.v2.fact.anyAttempts") },
    { icon: Clock, text: quiz?.duration ? t("editor.quiz.v2.minutesN", { count: quiz.duration }) : t("editor.quiz.v2.fact.anyTime") },
    { icon: Trophy, text: t(`editor.quiz.v2.fact.mode.${MODE_KEY[quiz?.scoringMode ?? "HIGHEST"]}`) },
  ];
  return (
    <div className="grid grid-cols-1 gap-3">
      <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-fg-muted">
        {facts.map(({ icon: Icon, text, warn }) => (
          <span key={text} className={cn("inline-flex items-center gap-1.5 [&_svg]:size-3.5 [&_svg]:text-fg-subtle", warn && "font-medium text-bad-strong [&_svg]:text-bad")}>
            <Icon aria-hidden />
            {text}
          </span>
        ))}
        <button type="button" onClick={onSettings} className="-my-1 inline-flex min-h-6 items-center rounded-sm px-1 text-sm font-semibold text-brand hover:underline">{tooMany ? t("editor.quiz.v2.fix") : t("editor.quiz.v2.change")}</button>
      </p>
      <ol className="m-0 -mx-4 -mb-4 list-none border-t border-line p-0 [&>li:last-child>button]:rounded-b-md">
        {questions.map((q, i) => {
          const type = kindOf(q.type);
          const Icon = type.icon;
          return (
            <li key={q.key} className="border-b border-line last:border-b-0">
              <button type="button" onClick={() => onOpen(q)} aria-label={t("editor.quiz.q.open", { n: i + 1 })} className="group flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-fast hover:bg-canvas/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/50">
                <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
                <Icon role="img" aria-label={t(`editor.quiz.q.types.${type.key}`)} className="size-4 shrink-0 text-fg-subtle" />
                <span className="min-w-0 flex-1 truncate text-sm text-fg">{q.text}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-subtle opacity-0 transition-[opacity,transform] duration-fast group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
