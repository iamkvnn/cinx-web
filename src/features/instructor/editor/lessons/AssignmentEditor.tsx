import { useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, FileUp, Paperclip, RefreshCw, RotateCcw, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AssignmentLessonApi } from "@/shared/api/endpoints/course-api";
import type { AssignmentLessonResponse } from "@/shared/types";
import { btn } from "../../ui/classes";
import { acceptFileTypes, COURSE_ASSIGNMENT_ATTACHMENT_TYPES, hasAllowedFileType } from "@/shared/lib/upload-policy";
import { studioKeys } from "../../lib/studio-keys";
import { useEditor } from "../editor-context";
import { orNull404 } from "../editor-data";
import type { FlatLesson } from "../editor-model";
import { formatSize } from "../lib/format";
import { percentOf, useUploadJobs } from "../lib/upload-store";
import { useAutosave } from "../lib/use-autosave";
import { inputClass } from "../ui/field-classes";
import { Field } from "../ui/fields";
import { writeAssignment } from "./content-links";
import { CriteriaSection } from "./CriteriaSection";
import { Section, TitleField } from "./LessonBits";
import { PrerequisitesSection } from "./PrerequisitesSection";
import { useLessonMeta } from "./use-lesson-meta";
import { KIND_TINT } from "../ui/kind-tint";
import { IconButton, InfoTip } from "../ui/Tip";

/** Bài tập (ew-editor ?asg): the brief (Markdown), attachments uploaded in the background, and the grading criteria. */
export function AssignmentEditor({ lesson }: { lesson: FlatLesson }) {
  const { t } = useTranslation("studio");
  const { courseId } = useEditor();
  const meta = useLessonMeta(lesson);
  const assignment = useQuery({
    queryKey: studioKeys.editorAssignment(courseId, lesson.id),
    queryFn: () => orNull404(() => AssignmentLessonApi.getAssigmentByLessonId(courseId, lesson.id)),
    staleTime: 30_000,
    retry: false,
  });

  return (
    <div>
      {assignment.isPending ? <span aria-busy className="skeleton block h-40 rounded-xl" /> : null}
      {assignment.isError ? (
        <div role="alert" className="flex items-center gap-2.5 text-[13.5px] text-fg-muted">
          {t("editor.lesson.loadFailed")}
          <button type="button" onClick={() => void assignment.refetch()} className={btn("ghost", "sm")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        </div>
      ) : null}
      {assignment.isSuccess ? <AssignmentBody lesson={lesson} data={assignment.data} basics={<TitleField value={meta.title} onChange={meta.setTitle} invalid={!meta.valid} />} /> : null}
      <CriteriaSection lessonId={lesson.id} />
      <PrerequisitesSection lesson={lesson} />
    </div>
  );
}

function AssignmentBody({ lesson, data, basics }: { lesson: FlatLesson; data: AssignmentLessonResponse | null; basics?: ReactNode }) {
  const { t, i18n } = useTranslation("studio");
  const { courseId, locked, tracker, uploads, toasts, refreshReadiness } = useEditor();
  const qc = useQueryClient();
  const exists = data !== null;
  const [description, setDescription] = useState(data?.description ?? "");
  const pickRef = useRef<HTMLInputElement>(null);
  const jobs = useUploadJobs(uploads).filter((j) => j.lessonId === lesson.id && j.kind === "attachment" && j.status !== "done");
  const deps = { courseId, qc, refreshReadiness };
  // POST needs a description: the first save waits for one, and so do the attachments
  const canWrite = exists || description.trim() !== "";

  useAutosave({
    id: `assignment-${lesson.id}`,
    value: description,
    tracker,
    enabled: canWrite && !locked,
    save: (value) => writeAssignment(deps, lesson.id, { description: value.trim() }),
  });

  function add(files: FileList | null) {
    const picked = Array.from(files ?? []);
    const allowed = picked.filter((file) => hasAllowedFileType(file.type, COURSE_ASSIGNMENT_ATTACHMENT_TYPES));
    if (allowed.length !== picked.length) toasts.push({ text: t("editor.assignment.unsupportedAttachment"), tone: "error" });
    for (const file of allowed) {
      uploads.start({
        file,
        kind: "attachment",
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        link: (fileKey) => writeAssignment(deps, lesson.id, { initialDescription: description.trim(), addAttachment: { fileKey, fileName: file.name, fileType: file.type || "application/octet-stream", fileSize: file.size } }),
      });
    }
  }

  async function remove(id: string) {
    try {
      await tracker.track(`assignment-att-${id}`, () => writeAssignment(deps, lesson.id, { removeAttachmentId: id }));
    } catch {
      toasts.push({ text: t("editor.errors.failed"), tone: "error", action: { label: t("common.retry"), onClick: () => void remove(id) } });
    }
  }
  const brief = (
    <Field id="assignment-description" label={t("editor.assignment.brief")} info={t("editor.assignment.briefHint")}>
      <textarea
        id="assignment-description"
        rows={6}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={t("editor.assignment.briefPlaceholder")}
        className={inputClass(false, "min-h-[140px] resize-y leading-relaxed")}
      />
    </Field>
  );
  return (
    <>
      <Section title={t("editor.group.assignment")} icon={ClipboardList} tone={KIND_TINT.ASSIGNMENT}>
        {basics}
        {brief}
        <div className="grid gap-1.5">
          <div className="flex min-h-5 items-center gap-1">
            <span className="text-sm font-medium">{t("editor.assignment.attachments")}</span>
            <InfoTip text={t("editor.assignment.attachmentsNote")} label={t("editor.assignment.attachments")} />
          </div>
          {(data?.attachments ?? []).map((a) => (
            <div key={a.id} className="flex items-center gap-2">
              <div className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-ctl bg-canvas px-3 text-sm ring-1 ring-inset ring-line">
                <Paperclip aria-hidden className="size-4 shrink-0 text-fg-subtle" />
                <span className="min-w-0 truncate font-medium">{a.fileName}</span>
                {a.fileSize ? <span className="shrink-0 text-xs text-fg-subtle">{formatSize(a.fileSize, i18n.language)}</span> : null}
              </div>
              {locked ? null : <IconButton label={t("editor.assignment.removeFile", { name: a.fileName })} icon={Trash2} tone="bad" onClick={() => a.id && void remove(a.id)} />}
            </div>
          ))}
          {jobs.map((job) => (
            <div key={job.id} className="flex h-9 items-center gap-2 rounded-ctl bg-canvas px-3 text-sm ring-1 ring-inset ring-line">
              <Paperclip aria-hidden className="size-4 shrink-0 text-fg-subtle" />
              <span className="min-w-0 flex-1 truncate">{job.name}</span>
              {job.status === "error" ? (
                <>
                  <span className="shrink-0 text-xs text-bad-strong">{job.failedAt === "link" ? t("editor.tray.linkFailed") : t("editor.upload.failedAt", { p: percentOf(job) })}</span>
                  <IconButton label={t("common.retry")} icon={RotateCcw} onClick={() => uploads.retry(job.id)} className="size-7" />
                </>
              ) : (
                <span role="progressbar" aria-label={job.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentOf(job)} className="block h-1 w-20 shrink-0 overflow-hidden rounded-full bg-soft"><i className="block h-full bg-brand" style={{ width: `${percentOf(job)}%` }} /></span>
              )}
              <IconButton label={`${t("common.cancel")} ${job.name}`} icon={X} onClick={() => uploads.cancel(job.id)} disabled={job.status === "linking"} className="size-7" />
            </div>
          ))}
          {locked ? null : (
            <div className="flex items-center gap-3">
              <input ref={pickRef} type="file" accept={acceptFileTypes(COURSE_ASSIGNMENT_ATTACHMENT_TYPES)} multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
              <button type="button" disabled={!canWrite} onClick={() => pickRef.current?.click()} className={btn("ghost", "sm")}><FileUp aria-hidden />{t("editor.assignment.addFile")}</button>
              {canWrite ? null : <small className="text-xs text-fg-subtle">{t("editor.assignment.needBrief")}</small>}
            </div>
          )}
        </div>
      </Section>
    </>
  );
}
