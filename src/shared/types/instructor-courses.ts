// Instructor Khoá học (claude-dev/2026-09-28-cinx-web-migration/api-contract-courses.md): the course list and the
// one-course reads under /api/v1/learning/instructor/courses, the invitations and the collaborator endpoints.

import type { PaginatedMetadata } from "./shared";

/** Derived on the server from status + publishStatus (contract § Lifecycle). */
export type CourseLifecycle = "DRAFT" | "IN_REVIEW" | "NEEDS_FIX" | "LIVE" | "ARCHIVED";
export const COURSE_LIFECYCLES: CourseLifecycle[] = ["LIVE", "NEEDS_FIX", "IN_REVIEW", "DRAFT", "ARCHIVED"];

/** OWNER ⊃ MANAGER ⊃ EDITOR (CourseMembershipRole). */
export type CourseRole = "OWNER" | "MANAGER" | "EDITOR";
export const COURSE_ROLES: CourseRole[] = ["OWNER", "MANAGER", "EDITOR"];

/** §1: one row of GET /api/v1/learning/instructor/courses, and §1b for one course. */
export interface InstructorCourseRow {
  id: string;
  title: string;
  /** the first 200 characters */
  description: string;
  thumbnailUrl: string | null;
  categoryName: string | null;
  lifecycle: CourseLifecycle;
  /** PUBLISHED, no publishStatus, and a draft exists */
  hasPendingChanges: boolean;
  myRole: CourseRole;
  ownerId: string;
  /** null when the user lookup failed */
  ownerName: string | null;
  lessonCount: number;
  readyLessonCount: number;
  durationMinutes: number;
  publishedAt: string | null;
  submittedAt: string | null;
  archivedAt: string | null;
  updatedAt: string;
  /** LIVE/NEEDS_FIX → publishedAt, IN_REVIEW → submittedAt, DRAFT → updatedAt, ARCHIVED → archivedAt */
  lifecycleDate: string | null;
  /** null for EDITOR */
  learners: number | null;
  /** null for EDITOR */
  waiting: number | null;
  /** items waiting over 48 h; null for EDITOR */
  overdue: number | null;
  /** notes of the latest rejection (NEEDS_FIX), else 0 */
  reviewNoteCount: number;
  rating: number | null;
  ratingCount: number;
}

export type InstructorCourseSort = "date" | "learners" | "waiting" | "title";
export type SortDir = "desc" | "asc";

export interface InstructorCourseListParams {
  page?: number;
  /** 30 by default, at most 100 */
  size?: number;
  q?: string;
  lifecycle?: CourseLifecycle[];
  role?: CourseRole[];
  categoryId?: string;
  sort?: InstructorCourseSort;
  dir?: SortDir;
}

/** §2: one PENDING membership of the caller. */
export interface CourseInvitation {
  courseId: string;
  courseTitle: string;
  thumbnailUrl: string | null;
  role: Exclude<CourseRole, "OWNER">;
  invitedAt: string;
  invitedBy: { id: string; name: string | null; avatarUrl: string | null };
}

export type LearnerFilter = "all" | "active" | "completed" | "inactive";
export type LearnerSort = "joined" | "progress" | "lastActivity" | "score";
export type LearnerCertificate = "NONE" | "PENDING" | "ISSUED" | "REJECTED";

/** §3: one learner of a course. No email (operator: "Chỉ tên, không email"). */
export interface CourseLearnerRow {
  userId: string;
  name: string | null;
  avatarUrl: string | null;
  /** the entitlement's grantedAt */
  joinedAt: string;
  progressPercent: number;
  completedItems: number;
  totalItems: number;
  /** 0–10 */
  avgScore: number | null;
  lastActivityAt: string | null;
  activeSeconds: number;
  certificate: LearnerCertificate;
  certificateRequestId: string | null;
}

export interface CourseLearnerParams {
  page?: number;
  /** 50 by default, at most 100 */
  size?: number;
  q?: string;
  filter?: LearnerFilter;
  sort?: LearnerSort;
  dir?: SortDir;
}

export interface CourseLearnerPage {
  page: PaginatedMetadata;
  items: CourseLearnerRow[];
  counts: Record<LearnerFilter, number>;
  newInLast30Days: number;
}

/** §4: one readable lesson of the course, in course order. */
export interface LessonReach {
  /** the lesson's stableId */
  lessonId: string;
  position: number;
  sectionTitle: string;
  title: string;
  type: "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";
  completedCount: number;
  /** completedCount × 100 / learners, one decimal */
  percent: number;
  questionCount: number;
}

export interface LessonReachResponse {
  learners: number;
  /** empty when learners is 0 */
  lessons: LessonReach[];
}

/** §5: one quiz of the course. */
export interface QuizSummary {
  lessonId: string;
  title: string;
  position: number;
  questionCount: number;
  /** SUBMITTED + GRADED sessions */
  attempts: number;
  learnersAttempted: number;
  /** 0–10, the latest submitted session per learner; null when none */
  averageScore: number | null;
  /** 0–100; null when none */
  passRate: number | null;
  /** sessions in PENDING_GRADE */
  pendingEssays: number;
}

/** §6: the email lookup of the invite dialog. */
export interface InstructorLookup {
  instructorId: string;
  name: string;
  avatarUrl: string | null;
}

export type CourseMembershipStatus = "PENDING" | "ACTIVE" | "DECLINED" | "REVOKED" | "SUSPENDED";

/** GET /api/v1/courses/{id}/collaborators (CourseInstructorMembershipResponse, gaining name and avatarUrl in §6). */
export interface CollaboratorResponse {
  instructorId: string;
  role: CourseRole;
  status: CourseMembershipStatus;
  invitedBy: string | null;
  invitedAt: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  /** the course's primary instructor (the owner) */
  primary: boolean;
  name: string | null;
  avatarUrl: string | null;
}

export interface InviteCollaboratorRequest {
  instructorId: string;
  role: Exclude<CourseRole, "OWNER">;
}
