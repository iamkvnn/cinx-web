import { useRef, useState, type ReactNode } from "react";
import { ChevronDown, RotateCcw, Upload, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/ui/Accordion";
import { btn } from "../../ui/classes";
import { formatMb } from "../lib/format";
import { percentOf, type UploadJob, type UploadStore } from "../lib/upload-store";
import { inputClass } from "../ui/field-classes";
import { Field } from "../ui/fields";
import { InlineSwitch } from "../ui/settings";
import { InfoTip } from "../ui/Tip";

/** "Tên bài": the lesson's name, saved by the lesson's autosave. */
export function TitleField({ value, onChange, invalid }: { value: string; onChange: (value: string) => void; invalid: boolean }) {
  const { t } = useTranslation("studio");
  return (
    <Field id="lesson-title" label={t("editor.lesson.title")} error={invalid ? t("editor.lesson.titleRequired") : undefined}>
      {/* a long name wraps instead of hiding its end; Enter never adds a line */}
      <textarea id="lesson-title" rows={1} value={value} maxLength={255} onChange={(e) => onChange(e.target.value.replaceAll("\n", " "))} onKeyDown={(e) => { if (e.code === "Enter" || e.code === "NumpadEnter") e.preventDefault(); }} aria-invalid={invalid || undefined} aria-describedby="lesson-title-d" className={inputClass(invalid, "block resize-none field-sizing-content")} />
    </Field>
  );
}

export function PreviewSwitch({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  const { t } = useTranslation("studio");
  // the switch right after its label; what it means sits behind the ⓘ
  return <InlineSwitch id="lesson-preview" label={t("editor.lesson.preview")} info={t("editor.lesson.previewHint")} checked={checked} onChange={onChange} />;
}

interface DropZoneProps {
  icon: LucideIcon;
  title: string;
  hint: string;
  action: string;
  accept: string;
  /** a rejected or accepted file; the caller validates the type */
  onFile: (file: File) => void;
  compact?: boolean;
}

/** The empty state of a lesson's file: drag a file here or choose one (ew-editor ?vid0). */
export function DropZone({ icon: Icon, title, hint, action, accept, onFile, compact }: DropZoneProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className={cn(
        "grid justify-items-center gap-2 rounded-xl border-[1.5px] border-dashed px-5 text-center text-[13px] leading-relaxed text-fg-muted",
        compact ? "py-9" : "py-11",
        over ? "border-brand bg-canvas" : "border-line-strong",
        "rounded-md border",
      )}
    >
      <Icon aria-hidden className="size-8 text-line-strong" strokeWidth={1.5} />
      <b className="text-[15px] font-semibold text-fg">{title}</b>
      {hint}
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) onFile(file); e.target.value = ""; }} />
      <button type="button" onClick={() => ref.current?.click()} className={btn("primary", "md", "mt-1.5")}><Upload aria-hidden />{action}</button>
    </div>
  );
}

/** Inline progress or failure of a file going up; the same job also shows in the tray. */
export function UploadCard({ job, store }: { job: UploadJob; store: UploadStore }) {
  const { t, i18n } = useTranslation("studio");
  const percent = percentOf(job);
  if (job.status === "error") {
    return (
      <div role="alert" className="mt-3 flex items-center gap-2.5 rounded-[10px] px-3.5 py-3 text-[13px] leading-snug shadow-[inset_0_0_0_1px_var(--color-bad)]">
        <span className="min-w-0 flex-1 text-bad-strong">
          <b className="font-semibold">{job.failedAt === "link" ? t("editor.tray.linkFailed") : t("editor.upload.failed")}</b>
          {job.failedAt === "link" ? null : <> · {t("editor.upload.cutAt", { p: percent })}</>}
        </span>
        <button type="button" onClick={() => store.retry(job.id)} className={btn("ghost", "sm")}><RotateCcw aria-hidden />{t("common.retry")}</button>
        <button type="button" onClick={() => store.cancel(job.id)} aria-label={`${t("common.cancel")} ${job.name}`} className={btn("plain", "sm", "px-2")}><X aria-hidden /></button>
      </div>
    );
  }
  return (
    <div className="mt-3 rounded-[10px] px-3.5 py-3 text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div className="flex items-center gap-2.5">
        <b className="min-w-0 flex-1 truncate font-medium">{job.name}</b>
        <span className="text-fg-subtle">{job.status === "queued" ? t("editor.tray.queued") : `${formatMb(job.loaded, i18n.language)}/${formatMb(job.total, i18n.language)} MB`}</span>
        <span className="font-medium tabular-nums">{percent}%</span>
        <button type="button" disabled={job.status === "linking"} title={job.status === "linking" ? t("editor.tray.linking") : undefined} onClick={() => store.cancel(job.id)} className={btn("ghost", "sm", "disabled:cursor-not-allowed disabled:opacity-50")}>{t("editor.upload.cancel")}</button>
      </div>
      <span role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 block h-[5px] overflow-hidden rounded-full bg-soft"><i className="block h-full bg-brand" style={{ width: `${percent}%` }} /></span>
    </div>
  );
}

/** The file of a lesson once uploaded: icon, name and size, and the replace button. */
export function FileCard({ icon: Icon, name, meta, action, onAction, disabled, children }: { icon: LucideIcon; name: string; meta: string; action: string; onAction: () => void; disabled?: boolean; children?: ReactNode }) {
  // the file reads like a read-only field, with its action beside it
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex h-9 min-w-0 flex-1 basis-56 items-center gap-2 rounded-ctl bg-canvas px-3 text-sm ring-1 ring-inset ring-line">
        <Icon aria-hidden className="size-4 shrink-0 text-fg-subtle" />
        <span className="min-w-0 truncate font-medium">{name}</span>
        <span className="min-w-0 shrink-[2] truncate text-xs text-fg-subtle">{meta}</span>
      </div>
      {children}
      <button type="button" onClick={onAction} disabled={disabled} className={btn("ghost", "md", "h-9")}><Upload aria-hidden />{action}</button>
    </div>
  );

}

/** A section of a lesson editor: a title, a small note, actions on the right, then the content. */
export function Section({ title, note, info, icon: Icon, tone, actions, children, defaultOpen = true }: { title: ReactNode; note?: ReactNode; info?: ReactNode; icon?: LucideIcon; tone?: string; actions?: ReactNode; children?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  // each group of a lesson's settings is a quiet card that folds from its heading; its icon says what it holds (the
  // lesson's own kind tint for the main one), what it is for sits behind an ⓘ, the fold sits at the far end
  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <section data-ed-card className="mt-3 rounded-md border border-line bg-surface first:mt-0">
        <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-4 pr-2">
          {Icon ? <span aria-hidden data-ed-icon className={cn("grid size-8 shrink-0 place-items-center rounded-ctl [&_svg]:size-4", tone ?? "bg-canvas text-fg-muted ring-1 ring-inset ring-line")}><Icon /></span> : null}
          <h2 className="m-0 flex min-w-0 flex-1 items-center gap-1">
            <CollapsibleTrigger asChild>
              <button type="button" className="flex min-h-9 min-w-0 items-center gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                <span className="shrink-0 text-sm font-semibold text-fg">{title}</span>
                {note ? <span className="min-w-0 truncate text-xs font-normal tabular-nums text-fg-subtle">{note}</span> : null}
              </button>
            </CollapsibleTrigger>
            {info ? <InfoTip text={info} label={typeof title === "string" ? title : ""} /> : null}
          </h2>
          {actions ? <span className="flex items-center gap-1.5 max-sm:order-last max-sm:w-full max-sm:justify-end">{actions}</span> : null}
          <CollapsibleTrigger asChild>
            <button type="button" tabIndex={-1} aria-label={typeof title === "string" ? title : undefined} className="grid size-8 shrink-0 place-items-center rounded-sm text-fg-subtle transition-colors duration-fast hover:bg-soft hover:text-fg">
              <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-base ease-standard", !open && "-rotate-90")} />
            </button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="@container grid grid-cols-1 gap-4 px-4 pb-4 [&>*]:my-0">{children}</div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );

}
