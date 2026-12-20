import { assignmentUpdate, type AssignmentPatch } from "./assignment-patch";
import type { QueryClient } from "@tanstack/react-query";
import { ArticleLessonApi, AssignmentLessonApi, VideoLessonApi } from "@/shared/api/endpoints/course-api";
import type { AssignmentLessonResponse, AttachmentDto } from "@/shared/types";
import { studioKeys } from "../../lib/studio-keys";
import { orNull404 } from "../editor-data";
import { keyFromUrl, readVideoSeconds } from "../editor-model";

export interface LinkDeps {
  courseId: string;
  qc: QueryClient;
  /** readiness and the lesson's own queries have changed */
  refreshReadiness: () => void;
}

/** POST the video when the lesson has none, PUT when it has; no fallback that could hide a real error. */
export async function linkVideo({ courseId, qc, refreshReadiness }: LinkDeps, lessonId: string, file: File, fileKey: string) {
  const [existing, seconds] = await Promise.all([orNull404(() => VideoLessonApi.getVideoByLessonId(courseId, lessonId)), readVideoSeconds(file)]);
  const body = { fileKey, fileName: file.name, fileType: file.type || "video/mp4", fileSize: file.size, duration: seconds };
  if (existing?.videoUrl) await VideoLessonApi.updateVideoLesson(courseId, lessonId, body);
  else await VideoLessonApi.createVideoLesson(courseId, lessonId, body);
  await qc.invalidateQueries({ queryKey: studioKeys.editorVideo(courseId, lessonId) });
  refreshReadiness();
}

export async function linkArticle({ courseId, qc, refreshReadiness }: LinkDeps, lessonId: string, file: File, fileKey: string) {
  const existing = await orNull404(() => ArticleLessonApi.getArticleByLessonId(courseId, lessonId));
  const body = { fileKey, fileName: file.name, fileType: file.type || "application/pdf", fileSize: file.size };
  if (existing?.articleUrl) await ArticleLessonApi.updateArticleLesson(courseId, lessonId, body);
  else await ArticleLessonApi.createArticleLesson(courseId, lessonId, body);
  await qc.invalidateQueries({ queryKey: studioKeys.editorArticle(courseId, lessonId) });
  refreshReadiness();
}

// ── assignments ──────────────────────────────────────────────────────────────

/** Older servers only return the CDN URL. */
function attachmentsOf(data: AssignmentLessonResponse | null): AttachmentDto[] {
  return (data?.attachments ?? []).map((a) => ({
    fileKey: a.fileKey ?? (a.attachmentUrl ? keyFromUrl(a.attachmentUrl) : ""),
    fileName: a.fileName ?? "",
    fileType: a.fileType ?? "application/octet-stream",
    fileSize: a.fileSize ?? 0,
  }));
}

const queues = new Map<string, Promise<unknown>>();

/** Serialised read-modify-write per lesson, since PUT replaces all attachments; POST (new lesson) needs a description. */
export function writeAssignment({ courseId, qc, refreshReadiness }: LinkDeps, lessonId: string, patch: AssignmentPatch) {
  const run = async () => {
    const current = await orNull404(() => AssignmentLessonApi.getAssigmentByLessonId(courseId, lessonId));
    let attachments = attachmentsOf(current);
    if (patch.removeAttachmentId) {
      const keep = (current?.attachments ?? []).map((a) => a.id !== patch.removeAttachmentId);
      attachments = attachments.filter((_, i) => keep[i]);
    }
    if (patch.addAttachment) attachments = [...attachments, patch.addAttachment];
    if (current) {
      await AssignmentLessonApi.updateAssignmentLesson(courseId, lessonId, assignmentUpdate(patch, attachments));
    } else {
      if (patch.removeAttachmentId) throw new Error("Assignment no longer exists");
      const description = patch.description ?? patch.initialDescription ?? "";
      await AssignmentLessonApi.createAssignmentLesson(courseId, lessonId, { description, attachments });
    }
    await qc.invalidateQueries({ queryKey: studioKeys.editorAssignment(courseId, lessonId) });
    refreshReadiness();
  };
  const next = (queues.get(lessonId) ?? Promise.resolve()).catch(() => undefined).then(run);
  queues.set(lessonId, next);
  return next.finally(() => {
    if (queues.get(lessonId) === next) queues.delete(lessonId);
  });
}
