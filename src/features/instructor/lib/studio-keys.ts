import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { InstructorInboxApi } from "@/shared/api/endpoints/instructor-api";
import type { CommentTemplateKind, InboxKind } from "@/shared/types";

/**
 * Query keys of the instructor studio (shell, Tổng quan, Hộp việc). Everything sits under "studio" so one prefix
 * refreshes it; the inbox list and the shell's summary share ["studio", "inbox"].
 */
export const studioKeys = {
  all: ["studio"] as const,
  inboxAll: ["studio", "inbox"] as const,
  summary: ["studio", "inbox", "summary"] as const,
  inbox: (q: string) => ["studio", "inbox", "groups", q] as const,
  overview: (from: string, to: string, courseId: string) => ["studio", "overview", from, to, courseId] as const,
  revenue: (from: string, to: string, courseId: string) => ["studio", "revenue", from, to, courseId] as const,
  grading: (lessonId: string) => ["studio", "grading", lessonId] as const,
  attachmentText: (submissionId: string, attachmentId: string) => ["studio", "attachment-text", submissionId, attachmentId] as const,
  questions: (lessonId: string) => ["studio", "questions", lessonId] as const,
  myAnswers: (lessonId: string) => ["studio", "my-answers", lessonId] as const,
  reviews: (courseId: string) => ["studio", "reviews", courseId] as const,
  certRequests: (courseId: string) => ["studio", "cert-requests", courseId] as const,
  certConditions: (courseId: string) => ["studio", "cert-conditions", courseId] as const,
  learners: (courseId: string, ids: string) => ["studio", "learners", courseId, ids] as const,
  reviewNotes: (courseId: string) => ["studio", "review-notes", courseId] as const,
  templates: (kind: CommentTemplateKind) => ["studio", "templates", kind] as const,
  activityAll: ["studio", "activity"] as const,
  activity: (days: number, kind: InboxKind | "all", courseId: string) => ["studio", "activity", days, kind, courseId] as const,
  // Khoá học: the list, then everything of one course under ["studio", "course", id] so one prefix refreshes it
  coursesAll: ["studio", "courses"] as const,
  courses: (q: string) => ["studio", "courses", q] as const,
  course: (courseId: string) => ["studio", "course", courseId] as const,
  courseLearners: (courseId: string, q: string) => ["studio", "course", courseId, "learners", q] as const,
  reach: (courseId: string) => ["studio", "course", courseId, "reach"] as const,
  quizzes: (courseId: string) => ["studio", "course", courseId, "quizzes"] as const,
  quizQuestions: (courseId: string, lessonId: string) => ["studio", "course", courseId, "quiz", lessonId] as const,
  team: (courseId: string) => ["studio", "course", courseId, "team"] as const,
  invitations: ["studio", "invitations"] as const,
  // The course editor: everything of one course under ["studio", "editor", id] so one prefix refreshes it
  editor: (courseId: string) => ["studio", "editor", courseId] as const,
  editorDraft: (courseId: string) => ["studio", "editor", courseId, "draft"] as const,
  editorCurriculum: (courseId: string, published: boolean) => ["studio", "editor", courseId, "curriculum", published] as const,
  editorReadiness: (courseId: string) => ["studio", "editor", courseId, "readiness"] as const,
  editorChanges: (courseId: string) => ["studio", "editor", courseId, "changes"] as const,
  editorVideo: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "video", lessonId] as const,
  editorVideoQuestions: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "video-questions", lessonId] as const,
  editorSubtitleJobs: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "subtitle-jobs", lessonId] as const,
  editorSubtitleContent: (courseId: string, lessonId: string, subtitleId: string) => ["studio", "editor", courseId, "subtitle-content", lessonId, subtitleId] as const,
  editorSubtitleWords: (courseId: string, lessonId: string, subtitleId: string) => ["studio", "editor", courseId, "subtitle-words", lessonId, subtitleId] as const,
  editorArticle: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "article", lessonId] as const,
  editorQuiz: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "quiz", lessonId] as const,
  editorAssignment: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "assignment", lessonId] as const,
  editorCriteria: (courseId: string, lessonId: string) => ["studio", "editor", courseId, "criteria", lessonId] as const,
  // quiz essays: the attempts waiting on one quiz lesson (graded ones stay in the cache until it refetches)
  quizEssays: (lessonId: string) => ["studio", "quiz-essays", lessonId] as const,
  quizSession: (sessionId: string) => ["studio", "quiz-session", sessionId] as const,
};

/** Counters of the studio nav: hidden while loading or failed. */
export function useInboxSummary() {
  return useQuery({
    queryKey: studioKeys.summary,
    queryFn: async ({ signal }) => (await InstructorInboxApi.getSummary({ signal })).data ?? null,
    staleTime: 60_000,
    retry: false,
  });
}

/** Every waiting group of every course; the course and kind filters are applied on the client. */
export function useInbox(q = "") {
  return useQuery({
    queryKey: studioKeys.inbox(q),
    queryFn: async ({ signal }) => (await InstructorInboxApi.getInbox({ q: q || undefined }, { signal })).data ?? null,
    staleTime: 30_000,
  });
}

/**
 * After any inbox action: the queue, the nav counters, the activity log and the old instructor pages
 * (their inline ["instructor", …] keys). Narrower than useRefresh, which refetches everything.
 */
export function useStudioRefresh() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: studioKeys.inboxAll }),
        queryClient.invalidateQueries({ queryKey: studioKeys.activityAll }),
        queryClient.invalidateQueries({ queryKey: ["studio", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["instructor"] }),
      ]),
    [queryClient],
  );
}
