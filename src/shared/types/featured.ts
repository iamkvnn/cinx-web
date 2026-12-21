// Maintained by hand against cinx learning `featured/*` and `dailyquiz/*` DTOs (Phase 3, H4 + K3).
import type { CourseResponse } from "./course";

export interface FeaturedPathCourse {
  id: string;
  title: string;
  thumbnailUrl?: string | null;
}

/** An explicitly curated lesson in a featured path, in learner-facing order. */
export interface FeaturedPathLesson {
  courseId: string;
  lessonId: string;
  orderIndex: number;
  phase?: string | null;
}

export interface FeaturedPath {
  id: string;
  name: string;
  /** e.g. "Backend Developer" — the word the catalog header cycles through */
  roleTitle: string;
  estimatedMonths: number;
  hoursPerWeek: number;
  sortOrder: number;
  active: boolean;
  courses: FeaturedPathCourse[];
  description?: string | null;
  outcomes?: string[];
  items?: FeaturedPathLesson[];
}

/** GET /api/v1/learning/featured-paths/{id}: the public path page (`/paths/:id`). */
export interface FeaturedPathDetail {
  id: string;
  name: string;
  roleTitle: string;
  estimatedMonths: number;
  hoursPerWeek: number;
  description?: string | null;
  outcomes: string[];
  items?: FeaturedPathLesson[];
  /** Published courses only, in path order. */
  courses: CourseResponse[];
}

export interface FeaturedCourse {
  id: string;
  sortOrder: number;
  active: boolean;
  course: CourseResponse;
}

export interface FeaturedReview {
  id: string;
  sortOrder: number;
  active: boolean;
  reviewId: string;
  rating: number | null;
  content: string | null;
  user: { name?: string; avatarUrl?: string } | null;
  course: { id: string; title: string } | null;
}

export interface PublicStats {
  learnerCount: number;
  instructorCount: number;
  courseCount: number;
}

export interface DailyQuiz {
  id: string;
  topic: string;
  prompt: string;
  codeSnippet?: string | null;
  options: { key: string; text: string }[];
  /** Public on purpose: a teaser, revealed client-side. */
  answerKey: string;
  explanation: string;
  day?: string | null;
}
