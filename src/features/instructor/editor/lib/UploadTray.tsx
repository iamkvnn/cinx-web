import { useEffect, useState } from "react";
import { Check, ChevronDown, FileText, ImageIcon, Paperclip, RotateCcw, Upload, Video, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/shared/lib/utils";
import { useNow } from "../../lib/use-now";
import { formatMb } from "./format";
import { percentOf, type UploadJob, type UploadKind } from "./upload-store";

interface UploadTrayProps {
  uploads: UploadJob[];
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onClear: () => void;
}

const KIND_ICON: Record<UploadKind, LucideIcon> = { video: Video, promo: Video, article: FileText, image: ImageIcon, attachment: Paperclip };

/** Fixed lower-right panel listing every upload; it hides a few seconds after all are done. */
export function UploadTray({ uploads, onCancel, onRetry, onClear }: UploadTrayProps) {
  const { t, i18n } = useTranslation("studio");
  const now = useNow(1000);
  const [open, setOpen] = useState(true);
  const active = uploads.filter((u) => u.status !== "done" && u.status !== "error").length;
  const done = uploads.filter((u) => u.status === "done").length;
  const settled = uploads.length > 0 && uploads.every((u) => u.status === "done");

  useEffect(() => {
    if (!settled) return;
    const timer = window.setTimeout(onClear, 6000);
    return () => window.clearTimeout(timer);
  }, [settled, onClear]);

  if (!uploads.length) return null;

  const detail = (job: UploadJob) => {
    const where = job.lessonTitle ? `${job.lessonTitle} · ` : "";
    if (job.status === "queued") return `${where}${t("editor.tray.queued")}`;
    if (job.status === "error") {
      return job.failedAt === "link" ? t("editor.tray.linkFailed") : t("editor.upload.failedAt", { p: percentOf(job) });
    }
    if (job.status === "done") return t("editor.tray.done", { lesson: job.lessonTitle ?? t(`editor.tray.kind.${job.kind}`) });
    if (job.status === "linking") return `${where}${t("editor.tray.linking")}`;
    const seconds = job.startedAt && job.loaded > 0 ? Math.max(1, Math.round(((job.total - job.loaded) / job.loaded) * ((now - job.startedAt) / 1000))) : null;
    return `${where}${t("editor.tray.progress", { loaded: formatMb(job.loaded, i18n.language), total: formatMb(job.total, i18n.language) })}${seconds ? ` · ${t("editor.tray.remaining", { s: seconds })}` : ""}`;
  };

  return (
    <section
      aria-label={t("editor.tray.label")}
      className="fixed bottom-5 right-[316px] z-[35] w-[360px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[14px] bg-surface shadow-[0_0_0_1px_var(--color-line),0_16px_40px_rgba(20,19,43,.2)] max-[1099px]:right-4"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-[46px] w-full items-center gap-2.5 bg-ink px-3.5 text-left text-[13px] font-bold text-white"
      >
        <Upload aria-hidden className="size-4" />
        {t("editor.tray.title", { n: active })}
        {done ? <small className="text-xs font-medium text-white/70">· {t("editor.tray.doneCount", { k: done })}</small> : null}
        <ChevronDown aria-hidden className={cn("ml-auto size-4 transition-transform", !open && "-rotate-180")} />
      </button>
      {open ? (
        <ul className="m-0 max-h-[300px] list-none overflow-y-auto p-0">
          {uploads.map((job) => {
            const Icon = KIND_ICON[job.kind];
            const percent = percentOf(job);
            return (
              <li key={job.id} className="grid min-h-[58px] grid-cols-[30px_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line px-3.5 py-2 first:border-t-0">
                <span aria-hidden className="grid size-[30px] place-items-center rounded-lg bg-soft text-fg-muted [&_svg]:size-[15px]"><Icon /></span>
                <span className="min-w-0">
                  <b className="block truncate text-[13px] font-semibold">{job.name}</b>
                  <small className={cn("block text-xs font-medium", job.status === "done" ? "text-ok-strong" : job.status === "error" ? "text-bad" : "text-fg-subtle")}>{detail(job)}</small>
                  {job.status === "uploading" || job.status === "queued" ? (
                    <span
                      role="progressbar"
                      aria-label={job.name}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      className="mt-1.5 block h-1 overflow-hidden rounded-full bg-soft"
                    >
                      <i className="block h-full bg-brand" style={{ width: `${percent}%` }} />
                    </span>
                  ) : null}
                </span>
                {job.status === "done" ? (
                  <Check aria-hidden className="size-4 text-ok" />
                ) : job.status === "error" ? (
                  <span className="flex gap-0.5">
                    <button type="button" onClick={() => onRetry(job.id)} aria-label={`${t("common.retry")} ${job.name}`} className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-soft [&_svg]:size-4"><RotateCcw aria-hidden /></button>
                    <button type="button" onClick={() => onCancel(job.id)} aria-label={`${t("common.cancel")} ${job.name}`} className="grid size-8 place-items-center rounded-lg text-fg-subtle hover:bg-soft [&_svg]:size-4"><X aria-hidden /></button>
                  </span>
                ) : (
                  <button type="button" disabled={job.status === "linking"} title={job.status === "linking" ? t("editor.tray.linking") : undefined} onClick={() => onCancel(job.id)} aria-label={`${t("common.cancel")} ${job.name}`} className="grid size-8 place-items-center rounded-lg text-fg-subtle hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4"><X aria-hidden /></button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
