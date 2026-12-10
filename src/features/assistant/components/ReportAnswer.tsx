import { useState } from "react";
import { Flag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { track } from "@/shared/analytics";
import { AssistantApi } from "@/shared/api/endpoints/assistant-api";
import { cn } from "@/shared/lib/utils";
import type { AnswerReportReason } from "@/shared/types";

const REASONS: AnswerReportReason[] = ["WRONG_CONTENT", "WRONG_CITATION", "NOT_WHAT_I_ASKED", "OTHER"];

/** "Báo sai" under a finished answer: a reason and an optional note; sending again replaces the report. */
export function ReportAnswer({ turnId }: { turnId: string }) {
  const { t } = useTranslation("assistant");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<AnswerReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");

  async function submit() {
    if (!reason) return;
    setState("busy");
    try {
      await AssistantApi.reportTurn(turnId, { reason, ...(note.trim() ? { note: note.trim() } : {}) });
      track("ai_feedback_submitted", { turnId, reason });
      setState("sent");
      setOpen(false);
    } catch {
      setState("failed");
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className={cn("inline-flex min-h-6 items-center gap-1 self-start text-xs font-bold hover:text-fg", state === "sent" ? "text-ok-strong" : "text-fg-subtle")}>
        <Flag aria-hidden className="size-3" />{state === "sent" ? t("report.sent") : t("report.action")}
      </button>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="mt-2 flex flex-col gap-1.5 rounded-xl bg-canvas p-2.5 shadow-[0_0_0_1px_var(--color-line)]">
      <b className="text-xs font-extrabold">{t("report.title")}</b>
      <div role="radiogroup" aria-label={t("report.title")} className="flex flex-col gap-1">
        {REASONS.map((value) => (
          <label key={value} className="flex items-center gap-2 text-[13px] font-semibold">
            <input type="radio" name={`report-${turnId}`} checked={reason === value} onChange={() => setReason(value)} />
            {t(`report.reasons.${value}`)}
          </label>
        ))}
      </div>
      <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("report.note")} aria-label={t("report.note")}
        className="resize-y rounded-lg border-0 bg-surface p-2 text-[13px] font-medium shadow-[inset_0_0_0_1.5px_var(--color-line-strong)]" />
      {state === "failed" ? <small role="alert" className="text-xs font-bold text-bad">{t("report.failed")}</small> : null}
      <div className="flex gap-2">
        <button type="submit" disabled={!reason || state === "busy"} className="h-8 rounded-[10px] bg-brand px-3 text-xs font-extrabold text-on-brand disabled:opacity-60">{t("report.send")}</button>
        <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-[10px] px-3 text-xs font-extrabold text-fg-muted hover:bg-soft">{t("report.cancel")}</button>
      </div>
    </form>
  );
}
