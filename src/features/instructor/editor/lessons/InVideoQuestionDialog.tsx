import { useState, type RefObject } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { VideoQuestionApi } from "@/shared/api/endpoints/course-api";
import type { VideoQuestionResponse } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";
import { mmss, parseMmss } from "../../lib/studio-format";
import { useEditor } from "../editor-context";
import { inputClass } from "../ui/field-classes";
import { Field } from "../ui/fields";
import { newOption } from "./option-draft";
import { OptionList, type OptionDraft } from "./OptionList";

interface InVideoQuestionDialogProps {
  lessonId: string;
  /** null: a new question */
  question: VideoQuestionResponse | null;
  /** where the player is when the dialog opens: the start of a new question's time */
  initialSecond: number;
  playerRef: RefObject<HTMLVideoElement | null>;
  onSaved: () => Promise<void>;
  onClose: () => void;
}

/** "Câu hỏi trong video" (ew-editor ?vq): the second it appears at, its type, the text, and the answers. */
export function InVideoQuestionDialog({ lessonId, question, initialSecond, playerRef, onSaved, onClose }: InVideoQuestionDialogProps) {
  const { t } = useTranslation("studio");
  const { courseId, tracker, toasts } = useEditor();
  const [time, setTime] = useState(mmss(question?.timestampSeconds ?? initialSecond));
  const [multi, setMulti] = useState(question?.questionType === "MULTI_CHOICE");
  const [text, setText] = useState(question?.questionText ?? "");
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    question?.options?.length
      ? question.options.map((o) => newOption({ id: o.id, text: o.optionText ?? "", correct: Boolean(o.isCorrect) }))
      : [newOption(), newOption()],
  );
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);

  const second = parseMmss(time);
  const correct = options.filter((o) => o.correct).length;
  const problems = {
    time: second === null,
    text: !text.trim(),
    options: options.some((o) => !o.text.trim()) || options.length < 2,
    correct: correct === 0 || (!multi && correct !== 1),
  };
  const invalid = Object.values(problems).some(Boolean);

  async function save() {
    setTried(true);
    if (invalid || saving || second === null) return;
    setSaving(true);
    try {
      await tracker.track(`vq-${question?.id ?? "new"}`, async () => {
        if (question?.id) {
          await VideoQuestionApi.updateQuestion(courseId, lessonId, question.id, {
            questionText: text.trim(),
            timestampSeconds: second,
            options: options.map((o) => ({ id: o.id, optionText: o.text.trim(), isCorrect: o.correct })),
          });
        } else {
          await VideoQuestionApi.createQuestion(courseId, lessonId, {
            questionText: text.trim(),
            questionType: multi ? "MULTI_CHOICE" : "SINGLE_CHOICE",
            timestampSeconds: second,
            options: options.map((o) => ({ optionText: o.text.trim(), isCorrect: o.correct })),
          });
        }
      });
      await onSaved();
      onClose();
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error" });
      setSaving(false);
    }
  }

  const setType = (next: boolean) => {
    setMulti(next);
    if (!next) {
      // single choice keeps only the first tick
      const first = options.findIndex((o) => o.correct);
      setOptions(options.map((o, i) => ({ ...o, correct: i === first })));
    }
  };

  return (
    <StudioDialog
      title={t("editor.vq.dialogTitle")}
      closeLabel={t("common.close")}
      onClose={() => (saving ? undefined : onClose())}
      className="w-[560px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void save()} disabled={saving} aria-busy={saving} className={btn("primary")}>
            {saving ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
            {t("editor.vq.save")}
          </button>
        </>
      }
    >
      <div className="px-5 pb-1 pt-4">
        <div className="grid grid-cols-2 items-end gap-4">
          <Field id="vq-time" label={t("editor.vq.second")} hint={t("editor.vq.secondHint")} error={tried && problems.time ? t("editor.vq.secondError") : undefined}>
            <input id="vq-time" value={time} onChange={(e) => setTime(e.target.value)} inputMode="numeric" aria-describedby="vq-time-d" aria-invalid={(tried && problems.time) || undefined} className={inputClass(tried && problems.time, "tabular-nums")} />
          </Field>
          <Field id="vq-from-video" label={<span aria-hidden>&nbsp;</span>} hint={<span aria-hidden>&nbsp;</span>}>
            <button type="button" id="vq-from-video" onClick={() => setTime(mmss(playerRef.current?.currentTime ?? 0))} className={btn("ghost", "md", "h-10")}><Play aria-hidden />{t("editor.vq.fromVideo")}</button>
          </Field>
        </div>
        <Field id="vq-type" label={t("editor.vq.type")}>
          <div role="radiogroup" aria-label={t("editor.vq.type")} className="flex flex-wrap gap-1.5">
            {[false, true].map((m) => (
              <button
                key={String(m)}
                type="button"
                role="radio"
                aria-checked={multi === m}
                disabled={Boolean(question?.id)}
                onClick={() => setType(m)}
                className={cn("h-8 rounded-lg px-3 text-[12.5px] font-semibold disabled:opacity-60", multi === m ? "bg-ink text-white" : "bg-surface text-fg-muted shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-fg")}
              >
                {t(m ? "editor.vq.multi" : "editor.vq.single")}
              </button>
            ))}
          </div>
        </Field>
        <Field id="vq-text" label={t("editor.vq.text")} error={tried && problems.text ? t("editor.vq.textError") : undefined}>
          <textarea id="vq-text" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} aria-describedby="vq-text-d" aria-invalid={(tried && problems.text) || undefined} className={inputClass(tried && problems.text, "min-h-[84px] resize-y")} />
        </Field>
        <Field id="vq-options" label={t("editor.vq.answers")} note={t("editor.vq.answersNote")} error={tried && (problems.options || problems.correct) ? t(problems.options ? "editor.vq.optionsError" : "editor.vq.correctError") : undefined}>
          <OptionList mode={multi ? "multi" : "single"} options={options} onChange={setOptions} labelPrefix={t("editor.vq.answerLabel")} />
        </Field>
      </div>
    </StudioDialog>
  );
}
