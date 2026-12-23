import { useEffect, useRef } from "react";
import { Inbox, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { inputClass } from "../ui/field-classes";
import { Field } from "../ui/fields";
import { OptionList } from "./OptionList";
import { Select } from "../ui/settings";
import { draftProblems, kindOf, QUESTION_TYPES, SCORINGS, withType, type DraftProblems, type QuestionDraft } from "./quiz-model";

const REFERENCE_MAX = 4000;
// the server takes up to 2,000 (learning V34), enough for a code snippet or a short case
const TEXT_MAX = 2000;
const EXPLANATION_MAX = 2000;

interface QuestionEditorProps {
  n: number;
  draft: QuestionDraft;
  onChange: (draft: QuestionDraft) => void;
  /** show what is missing (after a refused step or a failed save) */
  showProblems: boolean;
  saving: boolean;
  failed: boolean;
  onRetry: () => void;
}

/** One question in the quiz workspace: its type (while new), text, answers and scoring; the workspace saves it. */
export function QuestionEditor({ n, draft, onChange, showProblems, saving, failed, onRetry }: QuestionEditorProps) {
  const { t } = useTranslation("studio");
  const first = useRef<HTMLTextAreaElement>(null);
  const problems: DraftProblems = draftProblems(draft);
  const saved = Boolean(draft.id);
  // the answers' shape; null for an essay, which has none
  const { mode, scored, minOptions } = kindOf(draft.type);

  // focus moves to the text only for a new question, so ↑ and ↓ keep stepping through saved ones
  const focusOnOpen = useRef(!draft.id);
  useEffect(() => {
    if (focusOnOpen.current) first.current?.focus();
  }, []);

  const scoringKey = SCORINGS.find((x) => x.value === draft.scoring)?.key ?? "allOrNothing";
  return (
    <div className="grid gap-6">
      {saved ? null : (
        <div role="radiogroup" aria-label={t("editor.quiz.q.type")} className="grid grid-cols-3 gap-2 max-sm:grid-cols-2">
          {QUESTION_TYPES.map(({ type, key, icon: Icon }) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={draft.type === type}
              onClick={() => onChange(withType(draft, type))}
              className={cn("flex min-h-14 items-start gap-2.5 rounded-ctl px-3 py-2.5 text-left ring-1 transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0", draft.type === type ? "bg-brand-subtle/50 text-brand ring-brand/60" : "text-fg-muted ring-line hover:bg-canvas hover:text-fg")}
            >
              <Icon aria-hidden />
              <span className="min-w-0">
                <b className="block text-sm font-semibold">{t(`editor.quiz.q.types.${key}`)}</b>
                <span className="block text-xs font-normal text-fg-muted">{t(`editor.quiz.v2.typeHint.${key}`)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <Field id={`q${n}-text`} label={t("editor.quiz.q.text")} error={showProblems && problems.text ? t("editor.quiz.q.textError") : undefined} counter={`${draft.text.length}/${TEXT_MAX}`} className="mb-0">
        <textarea
          ref={first}
          id={`q${n}-text`}
          rows={3}
          maxLength={TEXT_MAX}
          value={draft.text}
          onChange={(e) => onChange({ ...draft, text: e.target.value })}
          aria-invalid={(showProblems && problems.text) || undefined}
          aria-describedby={`q${n}-text-d`}
          className={inputClass(showProblems && problems.text, "min-h-24 resize-y text-base field-sizing-content")}
        />
      </Field>
      {mode === null ? (
        <>
          <p className="m-0 flex gap-2.5 rounded-sm px-3.5 py-3 text-sm leading-relaxed text-fg-muted ring-1 ring-line [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-brand">
            <Inbox aria-hidden />
            <span>{t("editor.quiz.q.essayInfo")} {t("editor.quiz.q.essayPoints")}</span>
          </p>
          <Field id={`q${n}-ref`} label={t("editor.quiz.q.reference")} info={t("editor.quiz.q.referenceNote")} counter={`${draft.reference.length}/${REFERENCE_MAX}`} className="mb-0">
            <textarea id={`q${n}-ref`} rows={3} maxLength={REFERENCE_MAX} value={draft.reference} onChange={(e) => onChange({ ...draft, reference: e.target.value })} className={inputClass(false, "min-h-24 resize-y field-sizing-content")} />
          </Field>
        </>
      ) : (
        <>
          <Field
            id={`q${n}-options`}
            label={t(`editor.quiz.q.answers.${mode}`)}
            info={t(`editor.quiz.q.answersNote.${mode}`)}
            error={showProblems && (problems.options || problems.correct || problems.match) ? t(problems.options ? "editor.vq.optionsError" : problems.match ? "editor.quiz.q.matchError" : "editor.vq.correctError") : undefined}
            className="mb-0"
          >
            <OptionList mode={mode} options={draft.options} onChange={(options) => onChange({ ...draft, options })} labelPrefix={t(`editor.quiz.q.optionLabel.${mode}`)} min={minOptions} />
          </Field>
          {scored ? (
            <Field id={`q${n}-scoring`} label={t("editor.quiz.q.scoring")} info={t(`editor.quiz.v2.scoringHint.${scoringKey}`)} className="mb-0 max-w-sm">
              <Select id={`q${n}-scoring`} value={draft.scoring} onChange={(v) => onChange({ ...draft, scoring: v as QuestionDraft["scoring"] })} options={SCORINGS.map((x) => ({ value: x.value, label: t(`editor.quiz.q.scoringModes.${x.key}`) }))} />
            </Field>
          ) : null}
        </>
      )}
      <Field id={`q${n}-why`} label={t("editor.quiz.q.explanation")} info={t("editor.quiz.q.explanationNote")} counter={`${draft.explanation.length}/${EXPLANATION_MAX}`} className="mb-0">
        <textarea id={`q${n}-why`} rows={2} maxLength={EXPLANATION_MAX} value={draft.explanation} onChange={(e) => onChange({ ...draft, explanation: e.target.value })} className={inputClass(false, "min-h-16 resize-y field-sizing-content")} />
      </Field>
      {failed ? (
        <p role="alert" className="m-0 inline-flex items-center gap-1.5 text-sm font-medium text-bad-strong">
          {t("editor.quiz.q.failed")} ·
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline [&_svg]:size-3.5"><RotateCcw aria-hidden />{t("common.retry")}</button>
        </p>
      ) : null}
      {saving ? <span className="sr-only" role="status">{t("editor.save.saving")}</span> : null}
    </div>
  );
}
