// Hand-maintained mirror of learning's MyCourseResponse and LearningActivitySummaryResponse.

export type CertificateStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface MyCourseNext {
  lessonId: string;
  lessonTitle: string;
  lessonType: "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";
  /** 1-based chapter position */
  sectionPosition: number;
  /** 1-based position inside the chapter */
  lessonPosition: number;
  /** where the video stopped; video lessons only */
  positionSeconds: number | null;
  remainingMinutes: number;
}

export interface MyCourseCertificate {
  id: string;
  status: CertificateStatus;
  certificateUrl: string | null;
  requestedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
}

/** One course of "Học tập của tôi" (`GET /api/v1/learning/my-courses`). */
export interface MyCourse {
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  category: { id: string; name: string } | null;
  instructor: { id: string; name: string } | null;
  grantedAt: string | null;
  totalItems: number;
  completedItems: number;
  completed: boolean;
  passed: boolean | null;
  avgScore: number | null;
  lastActivityAt: string | null;
  /** null once the course is completed */
  next: MyCourseNext | null;
  hasCertificate: boolean;
  /** the caller's request in any status; null before applying */
  certificate: MyCourseCertificate | null;
}

/** `GET /api/v1/learning/activity/summary`: total study time and each day of the current week, Monday first. */
export interface ActivitySummary {
  totalSeconds: number;
  weekStart: string;
  days: { date: string; seconds: number }[];
}
