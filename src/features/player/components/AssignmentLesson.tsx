import { useState } from "react";
import { Clock, Download, Eye, EyeOff, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getAssignmentSubmissionAction, submitAssignmentAction } from "@/features/learning/api/learning";
import { LearningPresignedUrlApi } from "@/shared/api/endpoints/learning-api";
import { cn } from "@/shared/lib/utils";
import { useConfirmStore } from "@/shared/stores/confirm-store";
import { useToastStore } from "@/shared/stores/toast-store";
import type { AssignmentLessonResponse } from "@/shared/types/course";
import type { AssignmentSubmissionResponse } from "@/shared/types/learning";
import { localeOf } from "@/shared/i18n";
import { acceptFileTypes, hasAllowedFileType, LEARNER_ASSIGNMENT_ATTACHMENT_TYPES } from "@/shared/lib/upload-policy";

interface AssignmentLessonProps {
  lessonId: string;
  assignment: AssignmentLessonResponse | null;
  submission: AssignmentSubmissionResponse | null;
  /** After a submit: locks change (a submitted assignment counts as done for prerequisites). */
  onSubmitted: () => void;
}

const MAX_BYTES = 10 * 1024 * 1024;
const card = "flex flex-col gap-2 rounded-[18px] bg-surface p-[18px] shadow-[0_0_0_1px_var(--color-line)]";
const size = (bytes?: number) => (!bytes ? "" : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

type PreviewKind = "image" | "pdf" | "video" | "text";
type AssignmentAttachment = { id?: string; fileName?: string; fileType?: string; fileSize?: number; attachmentUrl?: string };

function previewKind(fileType?: string, fileName?: string): PreviewKind | null {
  const type = (fileType ?? "").toLowerCase();
  const name = (fileName ?? "").toLowerCase();
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(name)) return "image";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (["video/mp4", "video/webm", "video/quicktime"].includes(type) || /\.(mp4|webm|mov)$/.test(name)) return "video";
  if (["text/plain", "text/csv"].includes(type) || /\.(txt|csv)$/.test(name)) return "text";
  return null;
}

function attachmentId(attachment: AssignmentAttachment, index: number) {
  return attachment.id ?? `${attachment.fileName ?? "attachment"}-${index}`;
}

function firstPreviewId(attachments?: AssignmentAttachment[], scope = "submission") {
  const index = (attachments ?? []).findIndex((attachment) => Boolean(attachment.attachmentUrl) && Boolean(previewKind(attachment.fileType, attachment.fileName)));
  const attachment = index < 0 ? undefined : attachments?.[index];
  return attachment ? `${scope}-${attachmentId(attachment, index)}` : null;
}

/** PUT to the presigned URL with progress, so the chip can show "đang tải n%". */
function upload(file: File, onProgress: (p: number) => void) {
  return new Promise<{ fileKey: string; fileName: string; fileType: string; fileSize: number }>((resolve, reject) => {
    const type = file.type || "application/octet-stream";
    LearningPresignedUrlApi.getPresignedUrl({ fileName: file.name, contentType: type }).then((res) => {
      const url = res.data?.presignedUrl;
      const key = res.data?.fileKey;
      if (!url || !key) { reject(new Error(res.message || file.name)); return; }
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.setRequestHeader("Content-Type", type);
      xhr.setRequestHeader("x-amz-acl", "public-read");
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
      xhr.onload = () => (xhr.status < 300 ? resolve({ fileKey: key, fileName: file.name, fileType: type, fileSize: Math.max(file.size, 1) }) : reject(new Error(file.name)));
      xhr.onerror = () => reject(new Error(file.name));
      xhr.send(file);
    }, reject);
  });
}

/** Brief on the left; the one submission with previews or downloads on the right, then waiting / graded. */
export function AssignmentLesson({ lessonId, assignment, submission, onSubmitted }: AssignmentLessonProps) {
  const { t, i18n } = useTranslation("player");
  const addToast = useToastStore((s) => s.addToast);
  const confirm = useConfirmStore((s) => s.confirm);
  const [work, setWork] = useState<AssignmentSubmissionResponse | null>(submission);
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [previewId, setPreviewId] = useState<string | null>(() => firstPreviewId(submission?.attachments) ?? firstPreviewId(assignment?.attachments, "resource"));
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(localeOf(i18n.language), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "");

  function renderAttachment(attachment: AssignmentAttachment, index: number, scope: "resource" | "submission") {
    const fileName = attachment.fileName ?? t("assignment.attachment");
    const url = attachment.attachmentUrl;
    const kind = previewKind(attachment.fileType, fileName);
    const id = `${scope}-${attachmentId(attachment, index)}`;
    const isOpen = previewId === id;
    return (
      <div key={id} className="overflow-hidden rounded-[10px] bg-canvas">
        <div className="flex min-h-[42px] items-center gap-2 px-3 py-1.5 text-[13px] font-bold">
          <FileText aria-hidden className="size-[15px] shrink-0 text-fg-subtle" />
          <span className="min-w-0 flex-1 truncate">{fileName}</span>
          <em className="text-xs font-semibold not-italic text-fg-subtle">{size(attachment.fileSize)}</em>
          {url && kind ? (
            <button type="button" onClick={() => setPreviewId(isOpen ? null : id)} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-bold text-brand hover:bg-soft">
              {isOpen ? <EyeOff aria-hidden className="size-3.5" /> : <Eye aria-hidden className="size-3.5" />}
              {isOpen ? t("assignment.hidePreview") : t("assignment.preview")}
            </button>
          ) : null}
          {url ? (
            <a href={url} download={fileName} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-bold text-brand hover:bg-soft">
              <Download aria-hidden className="size-3.5" />{t("assignment.download")}
            </a>
          ) : null}
        </div>
        {url && kind && isOpen ? kind === "image" ? (
          <img src={url} alt={fileName} loading="lazy" className="max-h-[560px] w-full bg-ink object-contain" />
        ) : kind === "video" ? (
          <video src={url} controls preload="metadata" className="max-h-[560px] w-full bg-ink" />
        ) : kind === "pdf" ? (
          <iframe src={url} title={fileName} className="block h-[min(70vh,760px)] min-h-[360px] w-full border-0 bg-white" />
        ) : (
          <iframe src={url} title={fileName} sandbox="" className="block h-[min(70vh,760px)] min-h-[360px] w-full border-0 bg-white" />
        ) : null}
      </div>
    );
  }

  function pick(list: FileList | null) {
    const next = Array.from(list ?? []);
    const allowed = next.filter((f) => hasAllowedFileType(f.type, LEARNER_ASSIGNMENT_ATTACHMENT_TYPES));
    const fits = allowed.filter((f) => f.size <= MAX_BYTES);
    setMessage(allowed.length !== next.length ? t("assignment.unsupportedType") : fits.length !== allowed.length ? t("assignment.tooBig") : undefined);
    setFiles((current) => [...current, ...fits]);
  }

  async function submit() {
    if (!content.trim() || !files.length || busy) return;
    if (!(await confirm({ title: t("assignment.confirmTitle"), message: t("assignment.confirmText", { count: files.length }), confirmText: t("assignment.submit"), cancelText: t("assignment.confirmBack"), type: "warning" }))) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const attachments = await Promise.all(files.map((f, i) => upload(f, (p) => setProgress((cur) => ({ ...cur, [`${i}-${f.name}`]: p })))));
      const res = await submitAssignmentAction(lessonId, { content: content.trim(), attachments });
      if (!res.success) throw new Error(res.error);
      const fresh = await getAssignmentSubmissionAction(lessonId);
      const submitted = fresh.success && fresh.data ? fresh.data : { assignmentId: lessonId, content: content.trim(), submissionTime: new Date().toISOString(), attachments };
      setWork(submitted);
      setPreviewId(firstPreviewId(submitted.attachments) ?? firstPreviewId(assignment?.attachments, "resource"));
      setFiles([]);
      addToast(t("assignment.sent"), "success");
      onSubmitted();
    } catch {
      addToast(t("assignment.failed"), "error");
    } finally {
      setBusy(false);
    }
  }

  const graded = typeof work?.score === "number";
  const passed = graded && (work?.score ?? 0) >= 5;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start gap-4 max-lg:grid-cols-1">
      <div className={card}>
        <small className="text-[11px] font-extrabold tracking-[.05em] text-brand">{t("assignment.brief")}</small>
        <p className="m-0 whitespace-pre-line text-sm font-medium leading-relaxed text-fg-muted">{assignment?.description}</p>
        {assignment?.attachments?.length ? (
          <div className="mt-1 flex flex-col gap-1.5">
            <b className="text-xs font-extrabold text-fg-subtle">{t("assignment.resources")}</b>
            {assignment.attachments.map((attachment, index) => renderAttachment(attachment, index, "resource"))}
          </div>
        ) : null}
        <span className="text-xs font-semibold text-fg-subtle">{t("assignment.rules")}</span>
      </div>

      {work ? (
        <div className={card}>
          <div className={cn("flex items-center gap-3 rounded-[14px] p-3", graded ? (passed ? "bg-ok-subtle" : "bg-bad-subtle") : "bg-amber-50")}>
            {graded ? (
              <span className={cn("grid size-16 shrink-0 place-content-center rounded-full text-[13px] font-extrabold", passed ? "bg-pop text-on-pop" : "bg-bad text-white")}>
                <b className="text-[22px] leading-none">{work.score}</b>/10
              </span>
            ) : <Clock aria-hidden className="size-[22px] text-warn-strong" />}
            <span>
              <b className={cn("block text-[15px] font-extrabold", graded ? (passed ? "text-ok-strong" : "text-bad") : "text-warn-strong")}>
                {graded ? t("assignment.graded", { result: passed ? t("assignment.pass") : t("assignment.fail") }) : t("assignment.waiting")}
              </b>
              <small className="text-xs font-semibold text-fg-subtle">{t("assignment.submittedAt", { t: when(work.submissionTime) })}</small>
              {graded && work.aiAssisted ? <small className="block text-xs font-semibold text-fg-subtle">{t("assignment.aiAssisted")}</small> : null}
            </span>
          </div>
          {work.feedback ? (
            <div className="rounded-xl bg-canvas p-3 text-[13.5px] font-medium leading-relaxed text-fg-muted"><b className="mb-0.5 block text-[12.5px] text-fg">{t("assignment.feedback")}</b>{work.feedback}</div>
          ) : null}
          {work.content ? <p className="m-0 whitespace-pre-line text-sm font-medium leading-relaxed text-fg-muted">{work.content}</p> : null}
          <div className="flex flex-col gap-1.5">
            {(work.attachments ?? []).map((attachment, index) => renderAttachment(attachment, index, "submission"))}
          </div>
        </div>
      ) : (
        <form className={card} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <b className="text-[15px] font-extrabold">{t("assignment.yours")}</b>
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("assignment.placeholder")}
            className="w-full resize-y rounded-xl border-0 bg-canvas p-3 text-sm font-medium leading-normal text-fg shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-brand)]"
          />
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
            className="flex cursor-pointer items-center gap-2.5 rounded-[14px] border-[1.5px] border-dashed border-line-strong p-4 text-[13px] font-medium text-fg-muted hover:border-brand"
          >
            <UploadCloud aria-hidden className="size-[22px] text-brand" />
            <span><b className="text-fg">{t("assignment.drop")}</b> · {t("assignment.dropHint")}</span>
            <input type="file" multiple accept={acceptFileTypes(LEARNER_ASSIGNMENT_ATTACHMENT_TYPES)} className="sr-only" onChange={(e) => { pick(e.target.files); e.currentTarget.value = ""; }} />
          </label>
          {files.length ? (
            <div className="flex flex-col gap-1.5">
              {files.map((f, i) => {
                const p = progress[`${i}-${f.name}`];
                return (
                  <span key={`${f.name}-${i}`} className="relative flex h-[38px] items-center gap-2 overflow-hidden rounded-[10px] bg-canvas px-3 text-[13px] font-bold">
                    <FileText aria-hidden className="size-[15px] text-fg-subtle" /><span className="min-w-0 truncate">{f.name}</span>
                    <em className="ml-auto text-xs font-semibold not-italic text-fg-subtle">{busy && p !== undefined && p < 100 ? t("assignment.uploading", { p }) : size(f.size)}</em>
                    {!busy ? (
                      <button type="button" onClick={() => setFiles((cur) => cur.filter((_, k) => k !== i))} aria-label={t("assignment.remove", { name: f.name })} className="grid size-6 place-items-center rounded-md text-fg-subtle hover:text-bad">
                        <X aria-hidden className="size-3.5" />
                      </button>
                    ) : null}
                    {busy && p !== undefined ? <i className="absolute bottom-0 left-0 h-[3px] bg-brand" style={{ width: `${p}%` }} /> : null}
                  </span>
                );
              })}
            </div>
          ) : null}
          {message ? <p role="alert" className="m-0 text-[13px] font-semibold text-warn-strong">{message}</p> : null}
          <div className="mt-1 flex items-center justify-between gap-3 text-xs font-semibold text-fg-subtle">
            <span>{t("assignment.needs")}</span>
            <button type="submit" disabled={busy || !content.trim() || !files.length} className="tactile inline-flex h-11 items-center gap-2 rounded-[14px] bg-brand px-5 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:opacity-60">
              {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}{t("assignment.submit")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
