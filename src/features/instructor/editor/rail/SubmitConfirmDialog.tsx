import { useState } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";

interface SubmitConfirmDialogProps {
  courseTitle: string;
  /** a live course sends its update, not the course */
  update: boolean;
  summary: { chapters: number; lessons: number; hours: number; minutes: number; price: string; goals: number; images: number };
  /** the POST; a rejection closes the dialog and the caller shows what the server found */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** "Gửi duyệt khoá “…”?" (ew-editor ?confirm): what goes, how long it takes, and the one button. */
export function SubmitConfirmDialog({ courseTitle, update, summary, onConfirm, onClose }: SubmitConfirmDialogProps) {
  const { t } = useTranslation("studio");
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      onClose();
    }
  }

  const rows: [string, string][] = [
    [t("editor.submit.curriculum"), t("editor.submit.curriculumValue", { chapters: summary.chapters, lessons: summary.lessons, h: summary.hours, m: summary.minutes })],
    [t("editor.submit.price"), summary.price],
    [t("editor.submit.goals"), t("editor.submit.goalsValue", { count: summary.goals })],
    [t("editor.submit.cover"), t("editor.submit.coverValue", { count: summary.images })],
  ];

  return (
    <StudioDialog
      title={t("editor.submit.title", { title: courseTitle })}
      closeLabel={t("common.close")}
      onClose={() => (busy ? undefined : onClose())}
      className="w-[540px]"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void confirm()} disabled={busy} aria-busy={busy} className={btn("primary")}>
            {busy ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Send aria-hidden />}
            {busy ? t("editor.rail.submitting") : t(update ? "editor.submit.update" : "editor.rail.submit")}
          </button>
        </>
      }
    >
      <div className="grid gap-3.5 px-5 py-4">
        <dl className="m-0 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_var(--color-line)]">
          {rows.map(([name, value]) => (
            <div key={name} className="flex min-h-[42px] items-center gap-3 border-t border-line px-3 text-[13px] first:border-t-0">
              <dt className="w-[90px] shrink-0 font-medium text-fg">{name}</dt>
              <dd className="m-0 text-fg-muted">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="m-0 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("editor.submit.note")}</p>
      </div>
    </StudioDialog>
  );
}
