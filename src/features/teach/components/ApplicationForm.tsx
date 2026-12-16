import { FileText, Upload, X } from "lucide-react";
import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/Button";
import { Field, Textarea } from "@/shared/ui/Field";
import { BIO_MAX, BIO_MIN, CV_MAX_BYTES, type Draft } from "../lib/application";

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
  onSubmit: () => void;
  again?: boolean;
  /** A CV from an earlier application is on file: sending without a new one reuses it. */
  hasCv?: boolean;
  sending?: boolean;
  failed?: boolean;
}

/** CV (PDF) and the introduction; checked on submit, so nothing is red while the person is still typing. */
export function ApplicationForm({ draft, onChange, onSubmit, again, hasCv, sending, failed }: Props) {
  const { t } = useTranslation("teach");
  const input = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<{ cv?: string; bio?: string }>({});
  const [over, setOver] = useState(false);

  function take(file: File | undefined) {
    if (!file) return;
    const error = file.type !== "application/pdf" ? t("cv.notPdf") : file.size > CV_MAX_BYTES ? t("cv.tooBig") : undefined;
    setErrors((e) => ({ ...e, cv: error }));
    if (!error) onChange({ ...draft, cv: file });
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    take(event.dataTransfer.files[0]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = { cv: draft.cv || hasCv ? undefined : t("cv.required"), bio: draft.bio.trim().length >= BIO_MIN ? undefined : t("bio.tooShort", { count: BIO_MIN }) };
    setErrors(next);
    if (!next.cv && !next.bio && !sending) onSubmit();
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={sending || undefined} className="grid gap-5">
      <div className="grid gap-1.5">
        <p className="m-0 text-sm font-semibold text-fg">{t("cv.label")}</p>
        {hasCv && !draft.cv ? (
          <div className="flex items-center gap-3 rounded-lg bg-soft p-3">
            <FileText className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{t("cv.onFile")}</span>
            <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()}>{t("cv.replace")}</Button>
          </div>
        ) : draft.cv ? (
          <div className="flex items-center gap-3 rounded-lg bg-brand-subtle p-3">
            <FileText className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{draft.cv.name}</span>
            <Button type="button" variant="ghost" size="iconSm" aria-label={t("cv.remove")} onClick={() => onChange({ ...draft, cv: null })}>
              <X aria-hidden />
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={drop}
            className={cn(
              "grid justify-items-center gap-1.5 rounded-lg border-2 border-dashed border-line-strong bg-soft px-4 py-7 text-center transition-colors duration-fast",
              "hover:border-brand hover:bg-brand-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
              over && "border-brand bg-brand-subtle",
            )}
          >
            <Upload className="size-6 text-brand" aria-hidden />
            <span className="text-sm font-semibold text-fg">{t("cv.pick")}</span>
            <span className="text-xs text-fg-subtle">{t("cv.hint")}</span>
          </button>
        )}
        <input ref={input} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} aria-label={t("cv.label")} onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
        {errors.cv ? <p role="alert" className="m-0 text-xs font-medium text-bad-strong">{errors.cv}</p> : null}
      </div>
      <Field label={t("bio.label")} hint={t("bio.hint", { count: BIO_MIN })} error={errors.bio} counter={`${draft.bio.length}/${BIO_MAX}`}>
        <Textarea rows={5} maxLength={BIO_MAX} value={draft.bio} placeholder={t("bio.placeholder")} onChange={(e) => onChange({ ...draft, bio: e.target.value })} />
      </Field>
      {failed && !sending ? <p role="alert" className="m-0 rounded-lg bg-bad-subtle px-4 py-3 text-sm text-bad-strong">{t("sendFailed")}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 max-w-xs text-xs text-fg-subtle">{t("private")}</p>
        <Button type="submit" variant="tactile" size="lg" loading={sending}>{sending ? t("sending") : again ? t("submitAgain") : t("submit")}</Button>
      </div>
    </form>
  );
}
