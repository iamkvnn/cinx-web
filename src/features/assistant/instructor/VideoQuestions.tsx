import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";

interface VideoQuestion {
  questionText: string;
  timestampSeconds: number;
  options: { optionText: string; isCorrect: boolean }[];
}

const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const field = "w-full rounded-lg border-0 bg-surface p-2 text-sm font-medium ring-1 ring-inset ring-line-strong";

/** The proposed questions of one video, each at its time. */
export function VideoQuestionsPreview({ preview }: { preview: Record<string, unknown> }) {
  const { t } = useTranslation("assistant");
  const questions = (preview.questions as VideoQuestion[] | undefined) ?? [];
  return (
    <>
      <b className="font-extrabold leading-snug">{String(preview.lessonTitle ?? "")}</b>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {questions.map((q) => (
          <li key={q.timestampSeconds} className="flex flex-col gap-1">
            <span className="font-bold leading-snug"><span className="mr-1.5 font-extrabold text-brand tabular-nums">{mmss(q.timestampSeconds)}</span>{q.questionText}</span>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {q.options.map((o, i) => (
                <li key={i} className={cn("rounded-lg px-2 py-1 font-semibold", o.isCorrect ? "bg-ok-subtle text-ok-strong" : "bg-surface")}>{o.optionText}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <small className="text-xs font-semibold leading-snug text-fg-subtle">{t("instructor.videoQuestionsNote")}</small>
    </>
  );
}

/** Edit each question's time, wording and answers, or leave one out. */
export function VideoQuestionsFields({ payload, onChange }: { payload: Record<string, unknown>; onChange: (p: Record<string, unknown>) => void }) {
  const { t } = useTranslation("assistant");
  const questions = (payload.questions as VideoQuestion[] | undefined) ?? [];
  const put = (at: number, next: Partial<VideoQuestion>) =>
    onChange({ ...payload, questions: questions.map((q, i) => (i === at ? { ...q, ...next } : q)) });
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {questions.map((q, i) => (
        <li key={i} className="flex flex-col gap-1.5 border-t border-line pt-2 first:border-t-0 first:pt-0">
          <span className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-fg-subtle">{t("instructor.videoSecond")}
              <input type="number" min={1} max={Number(payload.durationSeconds ?? 0)} value={q.timestampSeconds}
                onChange={(e) => put(i, { timestampSeconds: Number(e.target.value) })} className={cn(field, "w-24 tabular-nums")} />
            </label>
            {questions.length > 1 ? (
              <button type="button" aria-label={t("instructor.removeQuestion", { n: i + 1 })} title={t("instructor.removeQuestion", { n: i + 1 })}
                onClick={() => onChange({ ...payload, questions: questions.filter((_, k) => k !== i) })}
                className="ml-auto grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft hover:text-bad"><Trash2 aria-hidden className="size-3.5" /></button>
            ) : null}
          </span>
          <textarea rows={2} value={q.questionText} aria-label={t("instructor.question")} onChange={(e) => put(i, { questionText: e.target.value })} className={cn(field, "resize-y")} />
          {q.options.map((o, k) => (
            <span key={k} className="flex items-center gap-2">
              <input type="checkbox" checked={o.isCorrect} aria-label={t("instructor.correct")}
                onChange={(e) => put(i, { options: q.options.map((x, n) => (n === k ? { ...x, isCorrect: e.target.checked } : x)) })} />
              <input value={o.optionText} aria-label={t("instructor.option", { n: k + 1 })}
                onChange={(e) => put(i, { options: q.options.map((x, n) => (n === k ? { ...x, optionText: e.target.value } : x)) })} className={field} />
            </span>
          ))}
        </li>
      ))}
    </ol>
  );
}
