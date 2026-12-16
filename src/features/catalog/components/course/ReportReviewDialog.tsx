import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { CourseDialog } from "./CourseDialog";

interface ReportReviewDialogProps {
  busy?: boolean;
  onClose: () => void;
  /** The reason sent: the chosen label, plus the note after " — " */
  onSend: (reason: string) => void;
}

/** A signed-in reader reports someone else's review. "Khác" needs the note. */
export function ReportReviewDialog({ busy, onClose, onSend }: ReportReviewDialogProps) {
  const { t } = useTranslation("course");
  const reasons = t("report.reasons", { returnObjects: true }) as string[];
  const [choice, setChoice] = useState(0);
  const [note, setNote] = useState("");
  const other = choice === reasons.length - 1;
  const valid = !other || note.trim().length > 0;

  return (
    <CourseDialog labelledBy="report-title" onClose={onClose} className="w-[480px] rounded-[22px] bg-surface p-6 text-fg shadow-[0_40px_80px_rgba(0,0,0,.35)]">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid || busy) return;
          onSend(note.trim() ? `${reasons[choice]} — ${note.trim()}` : reasons[choice]);
        }}
      >
        <h2 id="report-title" className="m-0 text-xl font-extrabold leading-snug">{t("report.title")}</h2>
        <p className="m-0 text-sm font-medium leading-normal text-fg-muted">{t("report.text")}</p>
        <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
          <legend className="mb-1.5 text-[13px] font-extrabold tracking-[.03em] text-fg-subtle">{t("report.reason")}</legend>
          {reasons.map((reason, i) => (
            <label key={reason} className={cn("flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm font-semibold", i === choice && "bg-brand-subtle text-brand")}>
              <input type="radio" name="report-reason" checked={i === choice} onChange={() => setChoice(i)} className="m-0 size-4 accent-[var(--color-brand)]" />
              {reason}
            </label>
          ))}
        </fieldset>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={other ? t("report.noteRequired") : t("report.note")}
          aria-label={t("report.noteLabel")}
          className="w-full resize-y rounded-[14px] border-0 bg-canvas px-3.5 py-3 text-[14.5px] font-medium leading-normal text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
        />
        <div className="flex justify-end gap-2.5">
          <button type="button" onClick={onClose} className="inline-flex h-11 items-center rounded-[14px] bg-surface px-4 text-sm font-bold text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] hover:bg-soft">
            {t("report.cancel")}
          </button>
          <button type="submit" disabled={!valid || busy} className="tactile inline-flex h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
            {t("report.send")}
          </button>
        </div>
      </form>
    </CourseDialog>
  );
}
