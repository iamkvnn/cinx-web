import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useToastStore } from "@/shared/stores/toast-store";
import { Button } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Checkbox, Field, Radio, Textarea } from "@/shared/ui/Field";
import { useModeration } from "../lib/moderation";
import type { CampusPerson } from "../lib/people";
import type { CampusHandle } from "../scene/engine";

/** The reasons the campus service accepts (`cinx/campus/src/reports.ts` › `REPORT_REASONS`). */
const REASONS = ["spam", "harassment", "inappropriate", "other"] as const;
type Reason = (typeof REASONS)[number];
const NOTE_MAX = 280;
// the room answers within a moment; past this the report counts as not sent
const REPLY_MS = 8000;

/**
 * Reports someone in the room: a reason, an optional note, and the choice to block them too. The room stores it for the
 * Cinx team; the dialog closes on its "sent" and stays open, with the text kept, when it was not.
 */
export function ReportDialog({ person, handle, onClose }: { person: CampusPerson | null; handle: CampusHandle | null; onClose: () => void }) {
  const { t } = useTranslation("campus");
  return (
    <Dialog open={!!person} onOpenChange={(o) => !o && onClose()}>
      {person && (
        <DialogContent size="md" title={t("people.reportDialog.title", { name: person.name })} description={t("people.reportDialog.hint", { name: person.name })}>
          <ReportForm key={person.id} person={person} handle={handle} onClose={onClose} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function ReportForm({ person, handle, onClose }: { person: CampusPerson; handle: CampusHandle | null; onClose: () => void }) {
  const { t } = useTranslation("campus");
  const id = useId();
  const toast = useToastStore((s) => s.addToast);
  const setBlocked = useModeration((s) => s.setBlocked);
  const alreadyBlocked = useModeration((s) => person.userId in s.blocked);
  const [reason, setReason] = useState<Reason | null>(null);
  const [note, setNote] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [sending, setSending] = useState(false);
  // the pending answer's listener and timer, dropped if the dialog closes first
  const pending = useRef<() => void>(() => undefined);
  useEffect(() => () => pending.current(), []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!handle || !person.id || !reason || sending) return;
    setSending(true);
    const finish = (ok: boolean) => {
      pending.current();
      setSending(false);
      if (!ok) return void toast(t("people.reportDialog.failed", { name: person.name }), "error");
      const block = alsoBlock && !alreadyBlocked;
      if (block) setBlocked(person.userId, person.name, true);
      toast(t(block ? "people.reportDialog.sentBlocked" : "people.reportDialog.sent", { name: person.name }), "success");
      onClose();
    };
    const stop = handle.listen({ report: finish });
    const timer = window.setTimeout(() => finish(false), REPLY_MS);
    pending.current = () => {
      stop();
      window.clearTimeout(timer);
      pending.current = () => undefined;
    };
    handle.report(person.id, reason, note.trim());
  };

  return (
    <form onSubmit={send} className="grid gap-4" noValidate>
      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-sm font-semibold text-fg">{t("people.reportDialog.reason")}</legend>
        {REASONS.map((r) => (
          <Radio key={r} name={`${id}-reason`} value={r} checked={reason === r} onChange={() => setReason(r)} label={t(`people.reportDialog.reasons.${r}`)} />
        ))}
      </fieldset>
      <Field label={t("people.reportDialog.note")} counter={`${note.length}/${NOTE_MAX}`}>
        <Textarea rows={3} className="resize-none" value={note} maxLength={NOTE_MAX} placeholder={t("people.reportDialog.notePlaceholder")} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {!alreadyBlocked && (
        <Checkbox className="rounded-lg bg-soft/70 p-3" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} label={t("people.reportDialog.alsoBlock", { name: person.name })} description={t("people.reportDialog.alsoBlockHint")} />
      )}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" onClick={onClose}>{t("people.reportDialog.cancel")}</Button>
        <Button type="submit" variant="tactile" disabled={!reason || !handle} loading={sending}>{t("people.reportDialog.send")}</Button>
      </div>
    </form>
  );
}
