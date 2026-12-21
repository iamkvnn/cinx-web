import { focusOnMount } from "../../editor/lib/focus-on-mount";
import { Fragment, useState } from "react";
import { Download, FileCode, FileText, Image as ImageIcon, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GradingAttachment, GradingSubmission, SubmissionLineComment } from "@/shared/types";
import { cn } from "@/shared/lib/utils";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { agoLabel } from "../../lib/studio-format";
import { btn, field } from "../../ui/classes";
import { Avatar } from "../../ui/StudioBits";
import { useAttachmentText } from "../inbox-data";

interface SubmissionViewerProps {
  submission: GradingSubmission;
  /** shown under their line */
  comments: SubmissionLineComment[];
  /** clicking a line number opens the editor; resolves when saved */
  onAddComment?: (c: { attachmentId: string; line: number; text: string }) => Promise<void>;
  onDeleteComment?: (commentId: string) => void;
  readOnly?: boolean;
  /** comments by this user can be deleted */
  myUserId?: string | null;
  now: number;
}

const isImage = (a: GradingAttachment) => a.fileType.startsWith("image/");
const isPdf = (a: GradingAttachment) => a.fileType.toLowerCase().includes("pdf") || a.fileName.toLowerCase().endsWith(".pdf");

/**
 * The submission itself (sg-studio .viewer): the learner's note, one tab per attachment. Text files come through
 * the /text endpoint with line numbers as buttons that open a line comment; images and PDFs inline; other files download.
 */
export function SubmissionViewer({ submission, comments, onAddComment, onDeleteComment, readOnly = false, myUserId, now }: SubmissionViewerProps) {
  const { t } = useTranslation("studio");
  const [tab, setTab] = useState<string | null>(submission.attachments[0]?.id ?? null);
  const active = submission.attachments.find((a) => a.id === tab) ?? submission.attachments[0];

  return (
    <div className="min-h-0 overflow-y-auto scrollbar-thin px-[22px] py-[18px]">
      <div className="mb-3 flex items-center gap-2.5">
        <Avatar src={submission.learnerAvatarUrl} name={submission.learnerName} size={34} />
        <div className="min-w-0">
          <b className="block truncate text-[14.5px] font-extrabold leading-tight">{submission.learnerName}</b>
          <small className="text-xs font-medium text-fg-subtle">{t("grade.submitted", { when: agoLabel(submission.submissionTime, now, t), n: submission.attempt })}</small>
        </div>
        <span className="flex-1" />
        {active?.textReadable && !readOnly ? <small className="text-[11px] font-bold text-fg-subtle max-sm:hidden">{t("grade.lineHint")}</small> : null}
      </div>
      {submission.content ? (
        <p className="m-0 mb-3 whitespace-pre-wrap rounded-[10px] bg-surface px-3 py-2.5 text-[13.5px] font-medium leading-relaxed text-fg shadow-[inset_0_0_0_1px_var(--color-line)]">{submission.content}</p>
      ) : null}
      {active ? (
        <div className="overflow-hidden rounded-xl bg-ink text-[#e7e6ff]">
          <div role="tablist" aria-label={t("grade.files")} className="flex gap-0.5 overflow-x-auto scrollbar-thin bg-[#211e52] p-1.5">
            {submission.attachments.map((a) => {
              const Icon = isImage(a) ? ImageIcon : a.textReadable ? FileCode : FileText;
              const current = a.id === active.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="tab"
                  aria-selected={current}
                  onClick={() => setTab(a.id)}
                  className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[7px] px-2.5 text-xs font-bold [&_svg]:size-[13px]", current ? "bg-ink text-white" : "text-[#b9b6ea] hover:text-white")}
                >
                  <Icon aria-hidden />
                  {a.fileName}
                </button>
              );
            })}
          </div>
          <div role="tabpanel" aria-label={active.fileName}>
            {active.textReadable ? (
              <TextFile
                key={active.id}
                submissionId={submission.id}
                attachment={active}
                comments={comments.filter((c) => c.attachmentId === active.id)}
                onAddComment={onAddComment}
                onDeleteComment={onDeleteComment}
                readOnly={readOnly}
                myUserId={myUserId}
              />
            ) : isImage(active) ? (
              <div className="grid place-items-center bg-[#0f0d2b] p-3">
                <img src={active.attachmentUrl} alt={active.fileName} className="max-h-[520px] max-w-full rounded-lg object-contain" />
              </div>
            ) : isPdf(active) ? (
              <div className="bg-white">
                <iframe
                  title={t("grade.pdfPreview", { file: active.fileName })}
                  src={active.attachmentUrl}
                  className="h-[min(72vh,850px)] min-h-[420px] w-full border-0"
                />
                <div className="flex items-center justify-between gap-3 border-t border-line px-3 py-2 text-xs font-medium text-fg-muted">
                  <span className="truncate">{active.fileName}</span>
                  <a href={active.attachmentUrl} target="_blank" rel="noreferrer" className="shrink-0 font-bold text-brand hover:underline">{t("grade.pdfOpen")}</a>
                </div>
              </div>
            ) : (
              <FileLink attachment={active} />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FileLink({ attachment, failed = false }: { attachment: GradingAttachment; failed?: boolean }) {
  const { t } = useTranslation("studio");
  return (
    <div className="flex flex-wrap items-center gap-2.5 p-4 text-[13px] font-bold [&>svg]:size-[18px]">
      <FileText aria-hidden className="text-[#b9b6ea]" />
      <span className="min-w-0 truncate">{failed ? t("grade.fileFailed") : attachment.fileName}</span>
      <a href={attachment.attachmentUrl} target="_blank" rel="noreferrer" download={attachment.fileName} className="ml-auto inline-flex min-h-6 items-center gap-1.5 text-[#c7d2fe] hover:underline [&_svg]:size-3.5">
        <Download aria-hidden />
        {t("grade.download")}
      </a>
    </div>
  );
}

interface TextFileProps {
  submissionId: string;
  attachment: GradingAttachment;
  comments: SubmissionLineComment[];
  onAddComment?: SubmissionViewerProps["onAddComment"];
  onDeleteComment?: (commentId: string) => void;
  readOnly?: boolean;
  myUserId?: string | null;
}

function TextFile({ submissionId, attachment, comments, onAddComment, onDeleteComment, readOnly = false, myUserId }: TextFileProps) {
  const { t } = useTranslation("studio");
  const text = useAttachmentText(submissionId, attachment.id, true);
  const [editing, setEditing] = useState<number | null>(null);

  if (text.isPending) {
    return (
      <div className="skeleton-on-ink grid gap-2 p-4">
        {[80, 60, 72, 40, 66].map((w, i) => <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />)}
      </div>
    );
  }
  if (text.isError) return <FileLink attachment={attachment} failed />;

  const lines = (text.data ?? "").replaceAll("\r\n", "\n").split("\n");
  const byLine = new Map<number, SubmissionLineComment[]>();
  for (const c of comments) byLine.set(c.line, [...(byLine.get(c.line) ?? []), c]);

  return (
    <div className="overflow-x-auto scrollbar-thin py-3.5 font-code text-[12.5px] leading-[1.7]">
      {lines.map((content, i) => {
        const n = i + 1;
        const notes = byLine.get(n) ?? [];
        return (
          <Fragment key={n}>
            <div className={cn("flex min-w-max pr-4", notes.length && "bg-[rgba(132,204,22,.14)] shadow-[inset_3px_0_0_#84cc16]")}>
              {readOnly ? (
                <span className="mr-3.5 w-[42px] shrink-0 select-none text-right text-[#5d5a99]">{n}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditing(editing === n ? null : n)}
                  aria-label={t("grade.commentLine", { n })}
                  aria-expanded={editing === n}
                  className="mr-3.5 w-[42px] shrink-0 select-none text-right text-[#5d5a99] hover:text-[#d9f99d] focus-visible:text-[#d9f99d] focus-visible:outline-none"
                >
                  {n}
                </button>
              )}
              <code className="whitespace-pre">{content || " "}</code>
            </div>
            {notes.map((c) => (
              <div key={c.id} className="mx-4 mb-2 ml-[56px] mt-1.5 flex gap-2.5 whitespace-normal rounded-[10px] bg-white px-3 py-2.5 font-learn text-[12.5px] font-medium leading-normal text-ink">
                <div className="min-w-0 flex-1">
                  <b className="block text-[11.5px] font-extrabold text-brand">{t("grade.commentLine", { n })}</b>
                  <span className="whitespace-pre-wrap">{c.content}</span>
                </div>
                {onDeleteComment && c.authorId === myUserId ? (
                  <button type="button" onClick={() => onDeleteComment(c.id)} aria-label={t("grade.commentDelete", { n })} className="grid size-6 shrink-0 place-items-center rounded-md text-fg-subtle hover:bg-soft [&_svg]:size-3.5">
                    <X />
                  </button>
                ) : null}
              </div>
            ))}
            {editing === n && onAddComment ? (
              <LineCommentEditor
                line={n}
                onCancel={() => setEditing(null)}
                onSave={async (value) => {
                  await onAddComment({ attachmentId: attachment.id, line: n, text: value });
                  setEditing(null);
                }}
              />
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}

function LineCommentEditor({ line, onSave, onCancel }: { line: number; onSave: (text: string) => Promise<void>; onCancel: () => void }) {
  const { t } = useTranslation("studio");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function save() {
    if (!value.trim() || saving) return;
    setSaving(true);
    setError(false);
    try {
      await onSave(value.trim());
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  return (
    <div className="mx-4 mb-2 ml-[56px] mt-1.5 grid gap-2 rounded-[10px] bg-white p-2.5 font-learn text-ink">
      <label className="grid gap-1.5">
        <b className="text-[11.5px] font-extrabold text-brand">{t("grade.commentLine", { n: line })}</b>
        <textarea
          ref={focusOnMount}
          rows={2}
          maxLength={2000}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              onCancel();
            } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              e.stopPropagation();
              void save();
            }
          }}
          className={cn(field, "text-[12.5px]")}
        />
      </label>
      {error ? <p role="alert" className="m-0 text-xs font-bold text-bad">{t("grade.commentFailed")}</p> : null}
      <div className="flex justify-end gap-1.5">
        <button type="button" onClick={onCancel} className={btn("ghost", "sm")}>{t("common.cancel")}</button>
        <button type="button" onClick={() => void save()} disabled={!value.trim() || saving} aria-busy={saving} className={btn("primary", "sm")}>{t("grade.commentSave")}</button>
      </div>
    </div>
  );
}
