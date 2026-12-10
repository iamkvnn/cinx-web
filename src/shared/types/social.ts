// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Domain types ───────────────────────────────────────────────

export interface UpdateReviewRequest {
  content: string;
  rating: number;
}

export interface UpdateReviewReplyRequest {
  content: string;
}

export interface UpdateQuestionRequest {
  title: string;
  content: string;
}

export interface QuestionDto {
  id?: string;
  courseId?: string;
  lessonId?: string;
  userId?: string;
  /** Author summary (null when the user service could not be reached). */
  user?: UserSummaryResponse | null;
  title?: string;
  content?: string;
  upvoteCount?: number;
  hasUpvoted?: boolean;
  answersCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateAnswerRequest {
  content: string;
}

export interface AnswerDto {
  id?: string;
  questionId?: string;
  parentAnswerId?: string;
  userId?: string;
  /** Author summary (null when the user service could not be reached). */
  user?: UserSummaryResponse | null;
  content?: string;
  isInstructorAnswer?: boolean;
  upvoteCount?: number;
  hasUpvoted?: boolean;
  markedHelpfulByCurrentUser?: boolean;
  depth?: number;
  repliesCount?: number;
  /** written from an AI draft */
  aiAssisted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AddToWishlistRequest {
  courseId: string;
}

export interface CreateReviewRequest {
  courseId: string;
  content: string;
  rating: number;
}

export interface CreateReportReviewRequest {
  reason: string;
}

export interface CreateReviewReplyRequest {
  content: string;
}

export interface CreateReviewReactionRequest {
  liked: boolean;
}

export interface CreateQuestionRequest {
  courseId: string;
  lessonId?: string;
  title: string;
  content: string;
}

export interface CreateQnAReportRequest {
  reason: string;
}

export interface CreateAnswerRequest {
  questionId: string;
  parentAnswerId?: string;
  content: string;
}

export interface PaginatedMetadata {
  page?: number;
  limit?: number;
  totalElements?: number;
  totalPages?: number;
}

export interface ReviewReactionResponse {
  id?: string;
  userId?: string;
  user?: UserSummaryResponse;
  reviewId?: string;
  liked?: boolean;
}

export interface ReviewReplyDto {
  id?: string;
  reviewId?: string;
  instructorId?: string;
  instructor?: UserSummaryResponse;
  content?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReviewResponse {
  id?: string;
  userId?: string;
  user?: UserSummaryResponse;
  courseId?: string;
  content?: string;
  rating?: number;
  reply?: ReviewReplyDto | null;
  reactions?: ReviewReactionResponse[];
  createdAt?: string;
  updatedAt?: string;
}

export interface UserSummaryResponse {
  userId?: string;
  name?: string;
  email?: string;
  role?: string;
  avatarUrl?: string;
}

export interface ReviewStatisticsResponse {
  reviewCount?: number;
  averageRating?: number;
  ratingDistribution?: Record<string, number>;
  replyRate?: number;
}

export interface AdminReportResponse {
  id?: string;
  reporterId?: string;
  reporter?: UserSummaryResponse;
  type?: "REVIEW" | "QUESTION" | "ANSWER";
  reason?: string;
  reportedContent?: ReportedContentResponse;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReportedContentResponse {
  id?: string;
  type?: "REVIEW" | "QUESTION" | "ANSWER";
  ownerId?: string;
  owner?: UserSummaryResponse;
  courseId?: string;
  lessonId?: string;
  questionId?: string;
  title?: string;
  content?: string;
  rating?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReportStatisticsOverviewResponse {
  reportsInRange?: number;
  reportsByType?: Record<string, number>;
  reportsByTime?: StatisticsByTimeResponse[];
  topReportedRefs?: TopReportedRefResponse[];
}

export interface StatisticsByTimeResponse {
  label?: string;
  value?: number;
}

export interface TopReportedRefResponse {
  refId?: string;
  type?: "REVIEW" | "QUESTION" | "ANSWER";
  reportCount?: number;
}

// ── Instructor Q&A (api-contract-studio.md § questions) ──────────

/** GET /api/v1/community/qna/instructor/lessons/{lessonId}/questions; sorted upvoteCount desc, createdAt asc. */
export interface InstructorLessonQuestion {
  id: string;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  userId: string;
  learnerName: string;
  learnerAvatarUrl: string | null;
  title: string;
  content: string;
  upvoteCount: number;
  createdAt: string;
  /** An answer with isInstructorAnswer = true exists. */
  answered: boolean;
}

/** GET …/lessons/{lessonId}/my-answers: the caller's instructor answers in the lesson, newest first, at most 20. */
export interface InstructorPastAnswer {
  answerId: string;
  questionId: string;
  questionTitle: string;
  content: string;
  createdAt: string;
  helpfulCount: number;
}

/** POST /api/v1/community/qna/answers/batch: one instructor answer per question. */
export interface BatchAnswerRequest {
  /** 1–20, distinct */
  questionIds: string[];
  /** 1–10000 */
  content: string;
  /** the instructor started from the assistant's draft; learners see "Có AI hỗ trợ" */
  aiAssisted?: boolean;
}

export interface BatchAnswerResult {
  results: { questionId: string; answerId: string | null; ok: boolean; error: string | null }[];
}

export interface CourseQnAStatisticsResponse {
  questionsInRange?: number;
  answersInRange?: number;
  unansweredQuestionCount?: number;
  instructorAnswerRate?: number;
  questionsByTime?: StatisticsByTimeResponse[];
}
