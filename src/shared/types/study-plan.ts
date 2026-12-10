// Maintained by hand against cinx learning `studyplan/*` DTOs (Phase 3, "Tuần của tôi").

export type StudyPlanSource = "PATH" | "COURSES";
export type PlanLessonType = "VIDEO" | "ARTICLE" | "QUIZ" | "ASSIGNMENT" | "LAB";

export interface PlanSession {
  courseId: string;
  courseTitle?: string | null;
  lessonId: string;
  lessonTitle?: string | null;
  sectionTitle?: string | null;
  lessonType?: PlanLessonType | null;
  minutes: number;
  status: "DONE" | "PLANNED";
}

export interface PlanDay {
  /** ISO date, Asia/Ho_Chi_Minh */
  date: string;
  free: boolean;
  dayOff: boolean;
  capacityMinutes: number;
  sessions: PlanSession[];
}

export interface PlanCourse {
  courseId: string;
  title?: string | null;
  thumbnailUrl?: string | null;
  completedItems: number;
  totalItems: number;
}

export interface StudyPlan {
  source: StudyPlanSource;
  minutesPerDay: number;
  /** ISO weekdays, 1 = Monday … 7 = Sunday */
  freeDays: number[];
  today: string;
  startDate: string;
  finishDate: string;
  baselineFinishDate?: string | null;
  lateDays: number;
  missedDaysLastWeek: number;
  remainingLessons: number;
  remainingMinutes: number;
  pathTitle?: string | null;
  courses: PlanCourse[];
  week: { from: string; to: string; days: PlanDay[] };
}

/** At most one reminder a day, at `hour` (8–20, Vietnam time); nothing between 21:00 and 08:00. */
export interface StudyReminder {
  enabled: boolean;
  hour: number;
}

export interface UpsertStudyPlan {
  source: StudyPlanSource;
  courseIds?: string[];
  freeDays: number[];
  minutesPerDay: number;
}

export interface StudyPlanPreview {
  finishDate: string;
  remainingMinutes: number;
  remainingLessons: number;
}

export interface DayOffResult {
  moved: number;
  plan: StudyPlan;
}

export interface LastActivity {
  courseId: string;
  courseTitle?: string | null;
  lessonId: string;
  lessonTitle?: string | null;
  sectionTitle?: string | null;
  lessonType?: PlanLessonType | null;
  positionSeconds?: number | null;
  remainingMinutes?: number | null;
  lastActivityAt: string;
}
