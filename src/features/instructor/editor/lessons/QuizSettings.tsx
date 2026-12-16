import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { QuizLessonApi } from "@/shared/api/endpoints/course-api";
import type { QuizLessonResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { useAutosave } from "../lib/use-autosave";
import { Field } from "../ui/fields";
import { InlineSwitch, Select, SettingGroup } from "../ui/settings";

type Mode = NonNullable<QuizLessonResponse["scoringMode"]>;
const MODES: { value: Mode; key: string }[] = [
  { value: "HIGHEST", key: "highest" },
  { value: "LATEST", key: "latest" },
  { value: "AVERAGE", key: "average" },
  { value: "FIRST", key: "first" },
];

interface QuizSettingsProps {
  lessonId: string;
  quiz: QuizLessonResponse;
  /** questions stored on the server now */
  questionCount: number;
  /** resolves when the question writes in flight are done: questions are saved before the settings */
  questionsSettled: () => Promise<unknown>;
}

/** Cài đặt of the quiz (ew-editor ?quiz): autosaved after the questions; a session size above the stored count is refused. */
export function QuizSettings({ lessonId, quiz, questionCount, questionsSettled }: QuizSettingsProps) {
  const { t } = useTranslation("studio");
  const { courseId, locked, tracker } = useEditor();
  const qc = useQueryClient();
  const [session, setSession] = useState(String(quiz.numberOfQuestionPerQuizSession ?? 1));
  const [attempts, setAttempts] = useState(quiz.maxAttempt ? String(quiz.maxAttempt) : "");
  const [minutes, setMinutes] = useState(quiz.duration ? String(quiz.duration) : "");
  const [review, setReview] = useState(quiz.isReviewAllowed ?? true);
  const [showAnswers, setShowAnswers] = useState(quiz.isShowAnswersOnReview ?? true);
  const [shuffleQuestions, setShuffleQuestions] = useState(quiz.shuffleQuestions ?? false);
  const [shuffleOptions, setShuffleOptions] = useState(quiz.shuffleOptions ?? false);
  const [mode, setMode] = useState<Mode>(quiz.scoringMode ?? "HIGHEST");

  const sessionN = Number(session);
  const attemptsN = Number(attempts);
  const minutesN = Number(minutes);
  const sessionBad = !Number.isInteger(sessionN) || sessionN < 1;
  const tooMany = !sessionBad && sessionN > questionCount;
  const attemptsBad = attempts !== "" && (!Number.isInteger(attemptsN) || attemptsN < 1);
  const minutesBad = minutes !== "" && (!Number.isInteger(minutesN) || minutesN < 0);
  const valid = !sessionBad && !tooMany && !attemptsBad && !minutesBad;

  useAutosave({
    id: `quiz-${lessonId}`,
    value: { session: sessionN, attempts, minutes, review, showAnswers, shuffleQuestions, shuffleOptions, mode },
    tracker,
    enabled: valid && !locked,
    invalid: !valid && !locked,
    save: async (v) => {
      await questionsSettled();
      await QuizLessonApi.updateQuizSettings(courseId, lessonId, {
        numberOfQuestionPerQuizSession: v.session,
        ...(v.attempts !== "" ? { maxAttempt: Number(v.attempts) } : {}),
        duration: v.minutes === "" ? 0 : Number(v.minutes),
        isReviewAllowed: v.review,
        isShowAnswersOnReview: v.showAnswers,
        shuffleQuestions: v.shuffleQuestions,
        shuffleOptions: v.shuffleOptions,
        scoringMode: v.mode,
      });
      await qc.invalidateQueries({ queryKey: studioKeys.editorQuiz(courseId, lessonId) });
    },
  });

  // the settings pane of the quiz workspace; labels above their fields, what each does behind an ⓘ
  const modeKey = MODES.find((m) => m.value === mode)?.key ?? "highest";
  const numberField = (id: string, unit: string, value: string, set: (v: string) => void, placeholder: string | undefined, bad: boolean) => (
    <span className={cn("flex h-9 w-full items-center rounded-ctl bg-surface pr-3 ring-1 ring-inset transition-shadow duration-fast focus-within:ring-2", bad ? "ring-bad focus-within:ring-bad" : "ring-line-strong hover:ring-fg-subtle/40 focus-within:ring-brand/60")}>
      <input id={id} inputMode="numeric" value={value} placeholder={placeholder} onChange={(e) => set(e.target.value.replace(/\D/g, ""))} aria-invalid={bad || undefined} aria-describedby={bad ? `${id}-d` : undefined} className="h-full min-w-0 flex-1 rounded-ctl border-0 bg-transparent px-3 text-sm tabular-nums placeholder:text-fg-subtle focus:ring-0" />
      <span className="text-sm text-fg-subtle">{unit}</span>
    </span>
  );
  return (
    <div className="grid gap-3">
      {!valid && !locked ? <p role="alert" className="m-0 text-sm font-semibold text-bad-strong">{t("editor.save.blocked")}</p> : null}
      <SettingGroup title={t("editor.quiz.v2.perAttempt")}>
        <div className="grid grid-cols-3 items-start gap-4 @max-xl:grid-cols-1">
          <Field id="quiz-session" label={t("editor.quiz.session")} info={t("editor.quiz.v2.sessionHint", { m: questionCount })} error={tooMany ? t("editor.quiz.tooMany", { n: sessionN, m: questionCount }) : sessionBad ? t("editor.quiz.sessionBad") : undefined} className="mb-0">
            {numberField("quiz-session", t("editor.quiz.v2.unitQuestions"), session, setSession, undefined, tooMany || sessionBad)}
          </Field>
          <Field id="quiz-attempts" label={t("editor.quiz.attempts")} info={t("editor.quiz.v2.attemptsHint")} error={attemptsBad ? t("editor.quiz.attemptsBad") : undefined} className="mb-0">
            {numberField("quiz-attempts", t("editor.quiz.v2.unitTimes"), attempts, setAttempts, t("editor.quiz.unlimited"), attemptsBad)}
          </Field>
          <Field id="quiz-minutes" label={t("editor.quiz.minutes")} info={t("editor.quiz.v2.minutesHint")} className="mb-0">
            {numberField("quiz-minutes", t("editor.quiz.minutesUnit"), minutes, setMinutes, t("editor.quiz.noLimit"), minutesBad)}
          </Field>
        </div>
        {tooMany && !locked ? <button type="button" onClick={() => setSession(String(questionCount))} className="-mt-2 justify-self-start text-sm font-semibold text-brand hover:underline">{t("editor.quiz.v2.useAll", { m: questionCount })}</button> : null}
        <Field id="quiz-mode" label={t("editor.quiz.mode")} info={t(`editor.quiz.v2.modeHint.${modeKey}`)} className="mb-0 max-w-sm">
          <Select id="quiz-mode" value={mode} onChange={(v) => setMode(v as Mode)} options={MODES.map((m) => ({ value: m.value, label: t(`editor.quiz.modes.${m.key}`) }))} />
        </Field>
      </SettingGroup>
      <SettingGroup title={t("editor.quiz.v2.afterSubmit")} tight>
        <InlineSwitch id="quiz-review" label={t("editor.quiz.review")} info={t("editor.quiz.v2.reviewHint")} checked={review} onChange={setReview} />
        <InlineSwitch id="quiz-answers" label={t("editor.quiz.showAnswers")} info={t("editor.quiz.v2.showAnswersHint")} checked={showAnswers && review} onChange={setShowAnswers} disabled={!review} />
      </SettingGroup>
      <SettingGroup title={t("editor.quiz.v2.order")} tight>
        <InlineSwitch id="quiz-shuffle-q" label={t("editor.quiz.shuffleQuestions")} info={t("editor.quiz.v2.shuffleQHint")} checked={shuffleQuestions} onChange={setShuffleQuestions} />
        <InlineSwitch id="quiz-shuffle-o" label={t("editor.quiz.shuffleOptions")} info={t("editor.quiz.v2.shuffleOHint")} checked={shuffleOptions} onChange={setShuffleOptions} />
      </SettingGroup>
    </div>
  );
}
