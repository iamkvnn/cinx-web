// Instructor studio (claude-dev/2026-09-28-cinx-web-migration/api-contract-studio.md):
// the inbox, the overview, the activity log and comment templates, all under /api/v1/learning/instructor.

export type InboxKind = "GRADING" | "QUESTIONS" | "REVIEWS" | "CERTIFICATES" | "QUIZ_ESSAYS" | "COURSE_REJECTED";
export type SourceStatus = "OK" | "FAILED";
/** OVERDUE: the oldest item waits over 48h, DUE_SOON: 24–48h, NEW: under 24h. */
export type Urgency = "OVERDUE" | "DUE_SOON" | "NEW";

export interface InboxSources {
  grading: SourceStatus;
  questions: SourceStatus;
  reviews: SourceStatus;
  certificates: SourceStatus;
  quizEssays: SourceStatus;
  courseRejected: SourceStatus;
}

export interface InboxCourse {
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  waiting: number;
}

export interface InboxGroup {
  /** Stable: `${kind}:${courseId}:${targetId}`. */
  key: string;
  kind: InboxKind;
  courseId: string;
  courseTitle: string;
  /** Assignment lessonId, question lessonId, courseId or quiz lessonId. */
  targetId: string;
  /** The target's own title: the lesson for GRADING, QUESTIONS and QUIZ_ESSAYS, the course otherwise. The UI adds the kind. */
  title: string;
  count: number;
  /** QUESTIONS only: the sum of upvoteCount, else 0. */
  upvotes: number;
  /** CERTIFICATES only: requests meeting the conditions, else 0. */
  eligible: number;
  oldestAt: string;
  urgency: Urgency;
  estimateMinutes: number;
  /** GRADING: graded today in this assignment; else 0. */
  progressDone: number;
}

export interface InboxResponse {
  sources: InboxSources;
  /** Every course of the instructor, sorted by waiting desc. */
  courses: InboxCourse[];
  /** Sorted by urgency, then oldestAt asc. */
  groups: InboxGroup[];
  doneToday: number;
}

export interface InboxSummary {
  waiting: number;
  overdue: number;
  pendingCertificates: number;
  courses: number;
}

export interface InstructorOverviewCourse {
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  status: string;
  publishStatus: string | null;
  learners: number;
  newLearners: number;
  completionPercent: number | null;
  rating: number | null;
  waiting: number;
}

export interface InstructorOverview {
  newLearners: number;
  newLearnersPrevious: number;
  totalLearners: number;
  rating: number | null;
  ratingPrevious: number | null;
  reviews: number;
  unrepliedReviews: number;
  waiting: number;
  overdue: number;
  /** Every day in the range, zeros included. */
  newLearnersByDay: { date: string; count: number }[];
  courses: InstructorOverviewCourse[];
}

export type ActivityAction =
  | "GRADED"
  | "ANSWERED"
  | "ANSWERED_TOGETHER"
  | "REVIEW_REPLIED"
  | "CERTIFICATE_APPROVED"
  | "CERTIFICATE_REJECTED"
  | "CONDITIONS_CHANGED";

export interface InstructorActivity {
  id: string;
  kind: InboxKind;
  action: ActivityAction;
  courseId: string;
  courseTitle: string;
  targetId: string;
  itemCount: number;
  /** English server text for logs; the first " · " part is the target title. */
  summary: string;
  createdAt: string;
}

export type CommentTemplateKind = "GRADE" | "QNA" | "REVIEW" | "CERT_REJECT";

export interface CommentTemplate {
  id: string;
  kind: CommentTemplateKind;
  content: string;
  createdAt: string;
}

export interface CreateCommentTemplateRequest {
  kind: CommentTemplateKind;
  /** 1–2000 characters. */
  content: string;
}
