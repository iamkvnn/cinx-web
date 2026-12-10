import type { CourseResponse } from "./course";

// Started from the old swagger-ts-codegen output; maintained by hand against the
// current cinx backend (see claude-dev/2026-09-28-cinx-web-migration/api-mapping.md).


// ── Enrollment (learning EnrollmentResponse) ────────────────────

/** GET /api/v1/enrollments — plain list, newest first, no course data (join with /courses/ids). */
export interface EnrollmentResponse {
  id: string;
  courseId: string;
  sourceOrderId?: string;
  grantedAt: string;
}

/** Frontend join of an enrollment and its course (EnrollmentApi.getEnrolledCourses). */
export interface EnrolledCourse {
  course: CourseResponse;
  enrolledAt: string;
  enrollmentId: string;
}

export interface CheckEnrollmentStatus {
  courseId: string;
  isEnrolled: boolean;
}

// ── Instructor statistics: the backend no longer serves these (/statistics/** was removed). ──
// Kept only until phase 2 removes the widgets that read them.

export interface CourseRevenueStats {
  courseId?: string;
  title?: string;
  revenue?: number;
}

export interface CourseStats {
  courseId?: string;
  title?: string;
  enrollmentCount?: number;
}

export interface EnrollmentByTimeResponse {
  label?: string;
  enrollmentCount?: number;
}

export interface InstructorStatisticsResponse {
  totalGrossRevenue?: number;
  totalNetRevenue?: number;
  enrollmentsInRange?: number;
  distinctLearnersInRange?: number;
  revenueByTime?: RevenueByTimeResponse[];
  enrollmentsByTime?: EnrollmentByTimeResponse[];
  topCoursesByRevenue?: CourseRevenueStats[];
  topCoursesByEnrollment?: CourseStats[];
}

export interface RevenueByTimeResponse {
  timeLabel?: string;
  grossRevenue?: number;
  netRevenue?: number;
}

export interface CourseStatisticsResponse {
  totalGrossRevenue?: number;
  totalNetRevenue?: number;
  revenueByTime?: RevenueByTimeResponse[];
}

export interface DashboardMetricsResponse {
  totalRevenue?: number;
  totalUsers?: number;
  newUsersThisMonth?: number;
  topEnrolledCourses?: CourseStats[];
  paidOrdersThisMonth?: number;
}

export interface AdminOverviewResponse {
  totalGrossRevenue?: number;
  totalPlatformFeeRevenue?: number;
  totalOrders?: number;
  enrollmentsInRange?: number;
  paidOrdersInRange?: number;
  distinctLearnersInRange?: number;
  platformRevenueByTime?: RevenueByTimeResponse[];
  enrollmentsByTime?: EnrollmentByTimeResponse[];
  topCoursesByRevenue?: CourseRevenueStats[];
  topCoursesByEnrollment?: CourseStats[];
}

export interface CourseRevenueResponse {
  courseId?: string;
  title?: string;
  enrollmentCount?: number;
  revenue?: number;
}

export interface InstructorRevenueResponse {
  totalRevenue?: number;
  revenueByMonth?: RevenueByTimeResponse[];
  courseRevenues?: CourseRevenueResponse[];
}

export interface UserEnrollmentSummaryResponse {
  enrolledCourseCount?: number;
  totalSpent?: number;
  paidOrderCount?: number;
}
