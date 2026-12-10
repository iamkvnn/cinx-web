import { useState } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toApiError } from "@/shared/api/errors";
import { cn } from "@/shared/lib/utils";
import { btn, chip, field } from "../../ui/classes";

const MIN_REASON = 5;

interface RejectReasonPickerProps {
  /** the learner, for the heading */
  name: string;
  /** preset reasons; picking one fills the message, which stays editable */
  presets: string[];
  /** rejects with the trimmed reason; throw to show the error */
  onSubmit: (reason: string) => Promise<void>;
  onCancel: () => void;
  className?: string;
}

/**
 * Reject a certificate with a reason the learner sees (required, ≥ 5 characters; 400 REJECTION_REASON_REQUIRED).
 * Used by the inbox certificates tool and the course page's Tương tác tab.
 */
export function RejectReasonPicker({ name, presets, onSubmit, onCancel, className }: RejectReasonPickerProps) {
  const { t } = useTranslation("studio");
  const [preset, setPreset] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = message.trim().length >= MIN_REASON;

  async function submit() {
    if (!ok || sending) return;
    setSending(true);
    setError(null);
    try {
      await onSubmit(message.trim());
    } catch (e) {
      setError(toApiError(e)?.code === "REJECTION_REASON_REQUIRED" ? t("cert.reasonMin") : t("cert.rejectFailed"));
      setSending(false);
    }
  }

  return (
    <div className={cn("grid gap-2.5 font-learn [&_p]:font-learn", className)}>
      <b className="text-[13px] font-extrabold leading-snug">{t("cert.rejectTitle", { name })}</b>
      <div role="group" aria-label={t("cert.presets")} className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={preset === p}
            onClick={() => {
              setPreset(p);
              setMessage(p);
            }}
            className={chip(false, preset === p ? "bg-bad-subtle text-bad shadow-none" : undefined)}
          >
            {p}
          </button>
        ))}
      </div>
      <label className="grid gap-1">
        <span className="sr-only">{t("cert.reasonLabel")}</span>
        <textarea
          value={message}
          rows={2}
          maxLength={500}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t("cert.reasonPlaceholder")}
          aria-invalid={Boolean(error) || undefined}
          className={cn(field, "min-h-16 resize-y")}
        />
      </label>
      {!ok && message.length > 0 ? <p className="m-0 text-xs font-bold text-warn-strong">{t("cert.reasonMin")}</p> : null}
      {error ? <p role="alert" className="m-0 text-xs font-bold text-bad">{error}</p> : null}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={btn("ghost")}>{t("common.cancel")}</button>
        <button type="button" onClick={() => void submit()} disabled={!ok || sending} aria-busy={sending} className={btn("badSolid")}>
          {sending ? <LoaderCircle aria-hidden className="animate-spin" /> : <Send aria-hidden />}
          {t("cert.rejectSend")}
        </button>
      </div>
    </div>
  );
}
