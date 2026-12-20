// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).

// ── Domain types ───────────────────────────────────────────────

/** POST/PUT /api/v1/learning/.../notes: positionSeconds only on video lessons. */
export interface LessonNoteRequest {
  content: string;
  positionSeconds?: number | null;
}

export interface LessonNote {
  id: string;
  courseId: string;
  lessonId: string;
  /** Set on the course-wide list */
  lessonTitle?: string | null;
  content: string;
  positionSeconds?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

/** GET /api/v1/learning/course-progress/{courseId}/locks */
export interface CourseLocks {
  locks: Record<string, string[]>;
}

export interface SetDailyGoalRequest {
  goalType: "XP" | "LEARNING_ITEMS_COMPLETED" | "VIDEOS_COMPLETED" | "QUIZZES_PASSED" | "ASSIGNMENTS_SUBMITTED" | "SPECIFIC_LESSON_COMPLETED";
  targetValue?: number;
  goalDate?: string;
  targetItemId?: string;
}

export interface DailyGoalResponse {
  id?: string;
  userId?: string;
  goalType?: "XP" | "LEARNING_ITEMS_COMPLETED" | "VIDEOS_COMPLETED" | "QUIZZES_PASSED" | "ASSIGNMENTS_SUBMITTED" | "SPECIFIC_LESSON_COMPLETED";
  targetValue?: number;
  currentValue?: number;
  goalDate?: string;
  targetItemId?: string;
  isCompleted?: boolean;
}

export interface CertificateRequestResponse {
  id?: string;
  userId?: string;
  courseId?: string;
  status?: "PENDING" | "APPROVED" | "REJECTED";
  certificateUrl?: string;
  requestedAt?: string;
  approvedAt?: string;
  rejectionReason?: string | null;
  rejectedAt?: string | null;
  /** PENDING items of the instructor lists only: the request checked against the course's certificate conditions. */
  checks?: CertificateChecks;
}

export interface CertificateChecks {
  completionPercent: number;
  lessonsDone: number;
  lessonsTotal: number;
  /** The lowest best-attempt score across the course quizzes; null when the course has none. */
  minQuizScore: number | null;
  failingQuiz: string | null;
  /** The lowest assignment score (ungraded counts as 0); null when the course has none. */
  minAssignmentScore: number | null;
  failingAssignment: string | null;
  /** The lowest best SUBMIT score across the course's labs; null when the course has none. */
  minLabScore?: number | null;
  failingLab?: string | null;
  eligible: boolean;
}

/** GET|PUT /api/v1/courses/{courseId}/certificate-conditions; defaults 100, 5, 5, 5, off. */
export interface CertificateConditions {
  courseId: string;
  /** 1–100 */
  minCompletionPercent: number;
  /** 0–10 */
  minQuizScore: number;
  /** 0–10 */
  minAssignmentScore: number;
  /** 0–10 */
  minLabScore: number;
  autoApprove: boolean;
  updatedAt: string | null;
}

export type CertificateConditionsRequest = Omit<CertificateConditions, "courseId" | "updatedAt">;

export interface CertificateConditionsImpact {
  pending: number;
  eligible: number;
}

export interface CertificateConditionsSaveResponse {
  conditions: CertificateConditions;
  /** Pending requests approved by this save (auto-approve on). */
  autoApproved: number;
}

export interface BatchApproveResult {
  results: { requestId: string; ok: boolean; error: string | null }[];
}

// ── Assignment grading (instructor) ─────────────────────────────

export interface AssignmentCriterion {
  id: string;
  title: string;
  description: string | null;
  maxPoints: number;
  orderIndex: number;
}

export interface GradingAttachment {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  attachmentUrl: string;
  /** Text types up to 512 KB: read through the /text endpoint. */
  textReadable: boolean;
}

export interface CriterionScore {
  criterionId: string;
  points: number;
}

export interface GradeAdjustment {
  id: string;
  /** ±, -10..10 */
  points: number;
  reason: string;
}

export interface SubmissionLineComment {
  id: string;
  attachmentId: string;
  line: number;
  content: string;
  authorId: string;
  createdAt: string;
}

export interface GradingSubmission {
  id: string;
  userId: string;
  learnerName: string;
  learnerAvatarUrl: string | null;
  content: string;
  submissionTime: string;
  attempt: number;
  /** Sent back as expectedVersion when grading. */
  version: number;
  attachments: GradingAttachment[];
  score: number | null;
  feedback: string | null;
  gradedAt: string | null;
  gradedBy: string | null;
  aiAssisted: boolean;
  criterionScores: CriterionScore[];
  adjustments: GradeAdjustment[];
  comments: SubmissionLineComment[];
}

/** GET /api/v1/assessments/assignments/{lessonId}/grading */
export interface AssignmentGrading {
  lessonId: string;
  courseId: string;
  title: string;
  description: string | null;
  /** Empty means the assignment has no criteria. */
  criteria: AssignmentCriterion[];
  /** Ungraded first by submissionTime asc, then graded by gradedAt desc. */
  submissions: GradingSubmission[];
}

/** PUT …/criteria: ordered; a non-empty list must total 10 (400 CRITERIA_TOTAL_NOT_10). */
export interface SaveCriteriaRequest {
  criteria: { id?: string; title: string; description?: string; maxPoints: number }[];
}

/** PUT …/assignment-submissions/{id}/grade */
export interface GradeSubmissionRequest {
  /** Must cover every criterion when criteria exist, empty otherwise. */
  criterionScores: CriterionScore[];
  /** Replaces the existing adjustments; reason 1–255. */
  adjustments: { points: number; reason: string }[];
  /** 0..10; a value that differs from the sum is stored as a manual override. */
  total: number;
  feedback: string | null;
  /** 409 SUBMISSION_ALREADY_GRADED when it differs (no payload: refetch the grading view). */
  expectedVersion: number;
  /** The instructor started from the assistant's suggestion; the learner sees it with the grade. */
  aiAssisted?: boolean;
}

export interface LineCommentRequest {
  attachmentId: string;
  /** ≥ 1 */
  line: number;
  /** 1–2000 */
  content: string;
}

export interface AttachmentTextResponse {
  content: string;
}

export interface EssayQuestionScore {
  questionId: string;
  score: number;
}

export interface GradeEssayRequest {
  scores: EssayQuestionScore[];
}

export interface QuizSessionResponse {
  id?: string;
  userId?: string;
  quizLessonId?: string;
  startTime?: string;
  endTime?: string;
  status?: "IN_PROGRESS" | "SUBMITTED" | "GRADED" | "PENDING_GRADE" | "NOT_ATTEMPTED";
  isReviewAllowed?: boolean;
  isShowAnswersOnReview?: boolean;
  quizSessionSubmission?: QuizSessionSubmissionResponse;
}

export interface QuizSessionSubmissionResponse {
  id?: string;
  userId?: string;
  submissionTime?: string;
  quizSessionId?: string;
  totalCorrectAnswers?: number;
  score?: number;
}

export interface ChooseQuizAnswerRequest {
  questionId: string;
  userAnswer: string;
}

export interface SubmitQuizSessionRequest {
  answers?: ChooseQuizAnswerRequest[];
}

export interface TrackingVideoLessonRequest {
  currentPosition: number;
}

export interface SubmitVideoQuestionRequest {
  videoAssessmentId: string;
  userAnswer: string;
}

export interface AttachmentRequest {
  fileKey: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

export interface CreateAssignmentSubmissionRequest {
  content: string;
  attachments: AttachmentRequest[];
}

export interface LearningActivityRequest {
  courseId: string;
  itemId?: string;
  activeSeconds: number;
}

export interface LearningPathItemRequest {
  courseId: string;
  lessonId: string;
  orderIndex?: number;
  /** The named phase, at most 60 characters; blank is stored as none. */
  phase?: string | null;
  isSuggested?: boolean;
}

export interface LearningPathRequest {
  title: string;
  description?: string;
  items: LearningPathItemRequest[];
}

export interface LearningPathItemResponse {
  id?: string;
  courseId?: string;
  lessonId?: string;
  orderIndex?: number;
  /** The named phase the lesson belongs to (the same for consecutive lessons); null for a path without phases. */
  phase?: string | null;
  isSuggested?: boolean;
  isCompleted?: boolean;
  /** Filled by GET /paths/{id}, create and update; absent in the list. */
  courseTitle?: string | null;
  courseThumbnailUrl?: string | null;
  lessonTitle?: string | null;
  lessonType?: "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB" | null;
  durationMinutes?: number | null;
  entitled?: boolean | null;
}

export type LearningPathStatus = "PENDING_PAYMENT" | "ACTIVE" | "COMPLETED" | "DROPPED";

export interface LearningPathResponse {
  id?: string;
  userId?: string;
  title?: string;
  description?: string;
  status?: LearningPathStatus;
  currentProgress?: number;
  totalItems?: number;
  completedItems?: number;
  /** ISO local UTC; null for paths created before dates were recorded. */
  createdAt?: string | null;
  completedAt?: string | null;
  droppedAt?: string | null;
  items?: LearningPathItemResponse[];
}

/** PUT /paths/{id}/items: the lessons in path order; title and description change only when sent. */
export interface LearningPathItemsUpdateRequest {
  title?: string;
  description?: string;
  items: LearningPathItemRequest[];
}

export interface UserStreakResponse {
  userId?: string;
  currentStreak?: number;
  highestStreak?: number;
  lastActivityDate?: string;
  /** The highest milestone (7, 30, 100) already celebrated in this run of the streak; 0 when none. */
  celebratedMilestone?: number;
  /** The count of a streak just broken and not yet shown as lost; null otherwise. */
  lostStreak?: number | null;
}

/** PUT /learning/streaks/me/seen: exactly one of the two. */
export type StreakSeenRequest = { milestone: 7 | 30 | 100 } | { lost: true };

export type OwlSkinSlot = "PALETTE" | "HEAD" | "FACE" | "EFFECT" | "HOLD";
export type OwlSkinUnlockRule = "FREE" | "STREAK" | "SEASON";

/** Skin code worn per slot; null is the default look there. */
export interface OwlOutfit {
  palette: string | null;
  head: string | null;
  face: string | null;
  effect: string | null;
  hold: string | null;
}

export interface OwlWardrobeItemResponse {
  code: string;
  slot: OwlSkinSlot;
  unlockRule: OwlSkinUnlockRule;
  streakDays?: number | null;
  /** Inclusive, Asia/Ho_Chi_Minh (yyyy-MM-dd). */
  seasonStartsOn?: string | null;
  seasonEndsOn?: string | null;
  seasonOpen: boolean;
  unlocked: boolean;
  unlockedAt?: string | null;
}

/** GET/PUT /api/v1/learning/owl/wardrobe */
export interface OwlWardrobeResponse {
  equipped: OwlOutfit;
  items: OwlWardrobeItemResponse[];
  highestStreak: number;
}

export interface PresignedUrlResponse {
  fileKey?: string;
  presignedUrl?: string;
}

export interface PaginatedMetadata {
  page?: number;
  limit?: number;
  totalElements?: number;
  totalPages?: number;
}

export interface QuizSessionOptionResponse {
  id?: string;
  optionText?: string;
  side?: string;
}

export interface QuizSessionQuestionResponse {
  id?: string;
  quizSessionId?: string;
  questionId?: string;
  questionType?: "SINGLE_CHOICE" | "MULTI_CHOICE" | "SHORT_TEXT" | "ORDERING" | "MATCHING" | "ESSAY";
  scoringMethod?: "ALL_OR_NOTHING" | "PARTIAL_CREDIT" | "NEGATIVE_MARK";
  questionOrder?: number;
  questionText?: string;
  userAnswer?: string;
  correctAnswer?: string;
  score?: number;
  options?: QuizSessionOptionResponse[];
  /** Why the answer is right; null unless the quiz shows answers on review. */
  explanation?: string | null;
  /** an AI draft helped write the question; shown even while answers are hidden */
  aiAssisted?: boolean;
}

export interface VideoLessonTrackingHistoryResponse {
  userId?: string;
  videoLessonId?: string;
  currentPosition?: number;
  lastTrackingTime?: string;
}

export interface InVideoAssessmentSubmissionResponse {
  videoLessonId?: string;
  videoAssessmentId?: string;
  userAnswer?: string;
  submissionTime?: string;
}

export interface QuizQuestionAnalyticsResponse {
  questionId?: string;
  totalAttempts?: number;
  correctAttempts?: number;
  accuracy?: number;
}

export interface CourseEngagementOverviewResponse {
  activeLearnersInRange?: number;
  totalLearningSeconds?: number;
  averageProgressPercent?: number;
  completionRate?: number;
  activityByTime?: LearningActivityByTimeResponse[];
}

export interface LearningActivityByTimeResponse {
  timeLabel?: string;
  activeSeconds?: number;
}

export interface CourseProgressResponse {
  id?: string;
  userId?: string;
  courseId?: string;
  isCompleted?: boolean;
  isPassed?: boolean;
  avgScore?: number;
  totalItems?: number;
  completedItems?: number;
  completionTime?: string;
}

export interface LearningItemProgressResponse {
  itemId?: string;
  isCompleted?: boolean;
  isPassed?: boolean;
  score?: number;
}

export interface AssignmentSubmissionAttachmentResponse {
  id?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  attachmentUrl?: string;
}

export interface AssignmentSubmissionResponse {
  id?: string;
  userId?: string;
  submissionTime?: string;
  assignmentId?: string;
  content?: string;
  score?: number;
  feedback?: string;
  attachments?: AssignmentSubmissionAttachmentResponse[];
  aiAssisted?: boolean;
}

export interface UserLearningSummaryResponse {
  completedCourseCount?: number;
  averageProgressPercent?: number;
  totalLearningSeconds?: number;
}

export interface CourseProgressSummaryResponse {
  courseId?: string;
  studentCount?: number;
  completedStudentCount?: number;
  averageProgressPercent?: number;
  completionRate?: number;
}

export interface CoursesProgressSummaryResponse {
  totalStudentProgressCount?: number;
  completedStudentProgressCount?: number;
  completionRate?: number;
  courses?: CourseProgressSummaryResponse[];
}
