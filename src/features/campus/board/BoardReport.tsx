import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert } from "lucide-react";
import { useToastStore } from "@/shared/stores/toast-store";
import { BOARD_LIMITS, type BoardReportReason } from "@/shared/types/campus-board";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Radio, Textarea } from "@/shared/ui/Field";
import { boardProblem, useBoardReport } from "../api/board";

const REASONS: BoardReportReason[] = ["spam", "harassment", "inappropriate", "other"];

export interface BoardReportTarget {
  target: "threads" | "replies";
  id: string;
  authorName: string;
}

/** Reports a thread or a reply: a reason and an optional note; the campus service stores it for the Cinx team. */
export function BoardReport({ target, onClose }: { target: BoardReportTarget | null; onClose: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      {target && (
        <DialogContent size="md" title={t(target.target === "threads" ? "board.report.thread" : "board.report.reply")} description={t("board.report.hint", { name: target.authorName })}>
          <ReportForm key={target.id} target={target} onClose={onClose} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function ReportForm({ target, onClose }: { target: BoardReportTarget; onClose: () => void }) {
  const { t } = useTranslation("campus");
  const id = useId();
  const toast = useToastStore((s) => s.addToast);
  const report = useBoardReport();
  const [reason, setReason] = useState<BoardReportReason | null>(null);
  const [note, setNote] = useState("");

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    report.mutate({ target: target.target, id: target.id, reason, note: note.trim() }, {
      onSuccess: () => {
        toast(t("board.report.sent"), "success");
        onClose();
      },
    });
  };

  return (
    <form onSubmit={send} className="grid gap-4" noValidate>
      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold text-fg">{t("people.reportDialog.reason")}</legend>
        {REASONS.map((r) => (
          <Radio key={r} name={`${id}-reason`} value={r} checked={reason === r} onChange={() => setReason(r)} label={t(`people.reportDialog.reasons.${r}`)} />
        ))}
      </fieldset>
      <Field label={t("people.reportDialog.note")} counter={`${note.length}/${BOARD_LIMITS.note}`}>
        <Textarea rows={3} className="resize-none" value={note} maxLength={BOARD_LIMITS.note} placeholder={t("people.reportDialog.notePlaceholder")} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {report.isError && (
        <p role="alert" className="m-0 flex items-start gap-2 text-sm font-medium text-bad-strong"><CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{t(`board.errors.${boardProblem(report.error)}`)}</p>
      )}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onClose}>{t("people.reportDialog.cancel")}</Button>
        <Button type="submit" variant="tactile" disabled={!reason} loading={report.isPending}>{t("people.reportDialog.send")}</Button>
      </div>
    </form>
  );
}
