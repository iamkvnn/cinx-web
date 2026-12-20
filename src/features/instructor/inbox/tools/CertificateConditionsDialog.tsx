import { useEffect, useMemo, useState } from "react";
import { Check, Info, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CertificateConditions, CertificateConditionsImpact, CertificateConditionsRequest } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { clamp, parseDecimal, roundHalf } from "../../lib/studio-format";
import { btn } from "../../ui/classes";
import { StudioDialog } from "../../ui/StudioDialog";

interface CertificateConditionsDialogProps {
  courseId: string;
  courseTitle: string;
  value: CertificateConditions;
  /** server-side count across every pending request; the impact line follows every change */
  onPreview?: (v: CertificateConditionsRequest) => Promise<CertificateConditionsImpact>;
  onSave: (v: CertificateConditionsRequest) => Promise<void>;
  onClose: () => void;
}

type Field = "minCompletionPercent" | "minQuizScore" | "minAssignmentScore" | "minLabScore";

/** "Sửa điều kiện" (sg-studio ?cond): four thresholds, auto-approve, and what they mean for the waiting requests. */
export function CertificateConditionsDialog({ courseTitle, value, onPreview, onSave, onClose }: CertificateConditionsDialogProps) {
  const { t } = useTranslation("studio");
  const [text, setText] = useState<Record<Field, string>>({
    minCompletionPercent: String(value.minCompletionPercent),
    minQuizScore: String(value.minQuizScore).replace(".", ","),
    minAssignmentScore: String(value.minAssignmentScore).replace(".", ","),
    minLabScore: String(value.minLabScore).replace(".", ","),
  });
  const [autoApprove, setAutoApprove] = useState(value.autoApprove);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = {
    minCompletionPercent: parseDecimal(text.minCompletionPercent),
    minQuizScore: parseDecimal(text.minQuizScore),
    minAssignmentScore: parseDecimal(text.minAssignmentScore),
    minLabScore: parseDecimal(text.minLabScore),
  };
  const valid =
    parsed.minCompletionPercent !== null && Number.isInteger(parsed.minCompletionPercent) && parsed.minCompletionPercent >= 1 && parsed.minCompletionPercent <= 100 &&
    parsed.minQuizScore !== null && parsed.minQuizScore >= 0 && parsed.minQuizScore <= 10 &&
    parsed.minAssignmentScore !== null && parsed.minAssignmentScore >= 0 && parsed.minAssignmentScore <= 10 &&
    parsed.minLabScore !== null && parsed.minLabScore >= 0 && parsed.minLabScore <= 10;
  const request = useMemo<CertificateConditionsRequest | null>(() => valid
    ? {
        minCompletionPercent: parsed.minCompletionPercent!,
        minQuizScore: clamp(roundHalf(parsed.minQuizScore!), 0, 10),
        minAssignmentScore: clamp(roundHalf(parsed.minAssignmentScore!), 0, 10),
        minLabScore: clamp(roundHalf(parsed.minLabScore!), 0, 10),
        autoApprove,
      }
    : null, [valid, parsed.minCompletionPercent, parsed.minQuizScore, parsed.minAssignmentScore, parsed.minLabScore, autoApprove]);
  const previewKey = request ? JSON.stringify(request) : null;
  const [previewState, setPreviewState] = useState<{ key: string; impact?: CertificateConditionsImpact; failed?: boolean } | null>(null);

  useEffect(() => {
    if (!request || !onPreview || !previewKey) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void onPreview(request).then(
        (impact) => { if (current) setPreviewState({ key: previewKey, impact }); },
        () => { if (current) setPreviewState({ key: previewKey, failed: true }); },
      );
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [request, onPreview, previewKey]);

  const currentPreview = previewKey && previewState?.key === previewKey ? previewState : null;
  const effect = currentPreview?.impact ?? null;

  async function save() {
    if (!request || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(request);
    } catch {
      setError(t("cond.failed"));
      setSaving(false);
    }
  }

  const row = (field: Field, title: string, unit: string, hint: string) => (
    <label aria-label={title} className="flex items-center gap-4 border-b border-line py-3">
      <span className="flex-1">
        <b className="block text-[13.5px] font-bold leading-snug">{title}</b>
        <small className="mt-0.5 block text-xs font-medium leading-snug text-fg-subtle">{hint}</small>
      </span>
      <span className="inline-flex items-center gap-2">
        <input
          value={text[field]}
          inputMode={field === "minCompletionPercent" ? "numeric" : "decimal"}
          onChange={(e) => setText((all) => ({ ...all, [field]: e.target.value }))}
          aria-invalid={parsed[field] === null || undefined}
          className="h-9 w-16 rounded-[9px] border-0 text-center text-sm font-extrabold tabular-nums shadow-[inset_0_0_0_1.5px_var(--color-line)] focus:shadow-[inset_0_0_0_1.5px_var(--color-brand)] focus:ring-0"
        />
        <em className="w-[118px] text-xs font-medium not-italic text-fg-muted">{unit}</em>
      </span>
    </label>
  );

  return (
    <StudioDialog
      title={t("cond.title")}
      subtitle={courseTitle}
      closeLabel={t("common.close")}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={btn("ghost")}>{t("common.cancel")}</button>
          <button type="button" onClick={() => void save()} disabled={!request || saving} aria-busy={saving} className={btn("primary")}>
            {saving ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
            {t("cond.save")}
          </button>
        </>
      }
    >
      <div className="grid gap-1 px-5 pb-4 pt-2.5">
        {row("minCompletionPercent", t("cond.completion"), t("cond.completionUnit"), t("cond.completionHint"))}
        {row("minQuizScore", t("cond.quiz"), t("cond.quizUnit"), t("cond.quizHint"))}
        {row("minAssignmentScore", t("cond.assignment"), t("cond.assignmentUnit"), t("cond.assignmentHint"))}
        {row("minLabScore", t("cond.lab"), t("cond.labUnit"), t("cond.labHint"))}
        <div className="flex items-center gap-4 py-3">
          <span className="flex-1">
            <b id="cond-auto" className="block text-[13.5px] font-bold leading-snug">{t("cond.auto")}</b>
            <small className="mt-0.5 block text-xs font-medium leading-snug text-fg-subtle">{t("cond.autoHint")}</small>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoApprove}
            aria-labelledby="cond-auto"
            onClick={() => setAutoApprove((v) => !v)}
            className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", autoApprove ? "bg-ok" : "bg-line-strong")}
          >
            <i aria-hidden className={cn("absolute top-[3px] size-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.2)] left-[3px] transition-transform motion-reduce:transition-none", autoApprove && "translate-x-4")} />
          </button>
        </div>
        <p aria-live="polite" className="m-0 flex gap-2 rounded-[10px] bg-brand-subtle px-3 py-2.5 text-[12.5px] font-medium leading-normal text-brand [&>svg]:mt-0.5 [&>svg]:size-[15px] [&>svg]:shrink-0">
          <Info aria-hidden />
          {!request
            ? t("cond.invalid")
            : !onPreview
              ? t("cond.impactNone")
              : currentPreview?.failed
                ? t("cond.impactFailed")
                : effect
                  ? t(autoApprove ? "cond.impactAuto" : "cond.impact", { n: effect.pending, e: effect.eligible, f: effect.pending - effect.eligible })
                  : t("cond.impactLoading")}
        </p>
        {error ? <p role="alert" className="m-0 text-xs font-bold text-bad">{error}</p> : null}
      </div>
    </StudioDialog>
  );
}
