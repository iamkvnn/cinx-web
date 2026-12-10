import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Avatar } from "@/shared/ui/Avatar";
import { Button, type ButtonProps } from "@/shared/ui/Button";
import { Dialog, DialogContent } from "@/shared/ui/Dialog";
import { Field, Textarea } from "@/shared/ui/Field";
import type { UserSummaryResponse } from "@/shared/types";

/** Who wrote a question or an answer: the face, the name, extra marks, and when. */
export function Byline({ user, fallback, when, title, compact, children, className }: {
  user?: UserSummaryResponse | null; fallback: string; when: string; title?: string; compact?: boolean; children?: ReactNode; className?: string;
}) {
  const name = user?.name || fallback;
  return (
    <div className={cn("flex min-w-0 items-center gap-2 text-sm", className)}>
      <Avatar name={name} src={user?.avatarUrl} size={compact ? "xs" : "sm"} />
      <b className="truncate font-bold text-fg">{name}</b>
      {children}
      <time title={title} className="ml-auto shrink-0 text-xs font-semibold text-fg-subtle">{when}</time>
    </div>
  );
}

/** Asks why a question or an answer is reported; learning takes the reason as free text. */
export function QnaReportDialog({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (reason: string) => Promise<boolean> }) {
  const { t } = useTranslation("player");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || busy) return;
    setBusy(true);
    const sent = await onSend(reason.trim());
    setBusy(false);
    if (sent) setReason("");
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" title={t("qna.reportTitle")} description={t("qna.reportText")}>
        <form className="grid gap-4" onSubmit={(e) => void submit(e)}>
          <Field label={t("qna.reportReason")}>
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="resize-y" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>{t("qna.cancel")}</Button>
            <Button type="submit" variant="tactile" disabled={!reason.trim()} loading={busy}>{t("qna.reportSend")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A quiet text action under a post (vote, answers, report, delete). */
export function PostAction({ className, ...props }: ButtonProps) {
  return <Button variant="ghost" size="sm" className={cn("gap-1.5 px-2 text-xs font-bold text-fg-subtle aria-pressed:text-brand", className)} {...props} />;
}
