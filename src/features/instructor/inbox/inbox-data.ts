import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CourseApi, CourseLearnerApi } from "@/shared/api/endpoints/course-api";
import { CommentTemplateApi, InstructorActivityApi } from "@/shared/api/endpoints/instructor-api";
import { AssignmentApi, CertificateApi } from "@/shared/api/endpoints/learning-api";
import { CourseQnAApi, ReviewApi } from "@/shared/api/endpoints/social-api";
import type { CommentTemplateKind, InboxGroup, InboxKind, InboxResponse } from "@/shared/types";
import { CODE_KINDS, URGENCY_ORDER, type KindCode } from "../lib/kinds";
import { studioKeys } from "../lib/studio-keys";

// ── the tools' data ───────────────────────────────────────────────

export function useGrading(lessonId: string) {
  return useQuery({
    queryKey: studioKeys.grading(lessonId),
    queryFn: async ({ signal }) => (await AssignmentApi.getGrading(lessonId, { signal })).data ?? null,
    staleTime: 15_000,
  });
}

export function useAttachmentText(submissionId: string, attachmentId: string, enabled: boolean) {
  return useQuery({
    queryKey: studioKeys.attachmentText(submissionId, attachmentId),
    queryFn: async ({ signal }) => (await AssignmentApi.getAttachmentText(submissionId, attachmentId, { signal })).data?.content ?? "",
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useLessonQuestions(lessonId: string) {
  return useQuery({
    queryKey: studioKeys.questions(lessonId),
    queryFn: async ({ signal }) => (await CourseQnAApi.getInstructorLessonQuestions(lessonId, { unanswered: true }, { signal })).data ?? [],
    staleTime: 15_000,
  });
}

export function useMyLessonAnswers(lessonId: string) {
  return useQuery({
    queryKey: studioKeys.myAnswers(lessonId),
    queryFn: async ({ signal }) => (await CourseQnAApi.getMyLessonAnswers(lessonId, { signal })).data ?? [],
    staleTime: 60_000,
    retry: false,
  });
}

export function useUnrepliedReviews(courseId: string) {
  return useQuery({
    queryKey: studioKeys.reviews(courseId),
    queryFn: async ({ signal }) =>
      (await ReviewApi.getReviewsByCourseId({ courseId, unreplied: true, page: 1, size: 50, sort: '{"createdAt":"ASC"}' }, { signal })).data ?? [],
    staleTime: 15_000,
  });
}

export function usePendingCertificates(courseId: string) {
  return useQuery({
    queryKey: studioKeys.certRequests(courseId),
    queryFn: async () => (await CertificateApi.getRequestsByCourse(courseId, { status: "PENDING", page: 1, size: 100, sort: '{"requestedAt":"ASC"}' })).data ?? [],
    staleTime: 15_000,
  });
}

export function useCertificateConditions(courseId: string) {
  return useQuery({
    queryKey: studioKeys.certConditions(courseId),
    queryFn: async ({ signal }) => (await CertificateApi.getConditions(courseId, { signal })).data ?? null,
    staleTime: 60_000,
  });
}

/** Names and avatars of learners the list carries only as ids (certificate requests). */
export function useLearnerNames(courseId: string, userIds: string[]) {
  const ids = [...new Set(userIds.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return useQuery({
    queryKey: studioKeys.learners(courseId, ids.join(",")),
    queryFn: () => CourseLearnerApi.getSummaries(courseId, ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useReviewNotes(courseId: string) {
  return useQuery({
    queryKey: studioKeys.reviewNotes(courseId),
    queryFn: async ({ signal }) => (await CourseApi.getReviewNotes(courseId, { signal })).data ?? { reason: null, notes: [] },
    staleTime: 60_000,
    retry: false,
  });
}

export function useCommentTemplates(kind: CommentTemplateKind) {
  return useQuery({
    queryKey: studioKeys.templates(kind),
    queryFn: async ({ signal }) => (await CommentTemplateApi.list(kind, { signal })).data ?? [],
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** "Lưu làm mẫu": saves the text as a template of that kind. */
export function useSaveTemplate(kind: CommentTemplateKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (content: string) => CommentTemplateApi.create({ kind, content: content.trim() }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studioKeys.templates(kind) }),
  });
}

export function useActivity(days: number, kind: InboxKind | null, courseId: string) {
  return useQuery({
    queryKey: studioKeys.activity(days, kind ?? "all", courseId || "all"),
    queryFn: async ({ signal }) =>
      (await InstructorActivityApi.list({ days, kind: kind ?? undefined, courseId: courseId || undefined }, { signal })).data ?? [],
    staleTime: 30_000,
  });
}

// ── the queue ─────────────────────────────────────────────────────

export interface InboxFilter {
  /** "all" or a courseId */
  course: string;
  kind: KindCode | null;
}

export function filterGroups(inbox: InboxResponse | null | undefined, filter: InboxFilter): InboxGroup[] {
  const kinds = filter.kind ? CODE_KINDS[filter.kind] : null;
  return (inbox?.groups ?? []).filter((g) => (filter.course === "all" || g.courseId === filter.course) && (!kinds || kinds.includes(g.kind)));
}

/** The queue order: urgency, then the oldest first (the server's order, kept after client filtering). */
export function sortGroups(groups: InboxGroup[]) {
  return [...groups].sort((a, b) => URGENCY_ORDER.indexOf(a.urgency) - URGENCY_ORDER.indexOf(b.urgency) || a.oldestAt.localeCompare(b.oldestAt));
}

/** The course the inbox opens on without ?course: the one with the most work, else every course. */
export function defaultCourse(inbox: InboxResponse | null | undefined) {
  const top = inbox?.courses.find((c) => c.waiting > 0);
  return top?.courseId ?? "all";
}
