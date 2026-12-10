import type { QuizSessionQuestionResponse } from "./learning";

type QuestionType = NonNullable<QuizSessionQuestionResponse["questionType"]>;
type ScoringMethod = NonNullable<QuizSessionQuestionResponse["scoringMethod"]>;

/** One question due for spaced review: an official quiz question the learner missed (no key until answered). */
export interface ReviewItem {
  reviewItemId: string;
  courseId: string;
  courseTitle: string | null;
  lessonId: string;
  lessonTitle: string | null;
  /** Leitner box 1–5 */
  box: number;
  questionId: string;
  questionText: string;
  questionType: QuestionType;
  scoringMethod: ScoringMethod;
  options: { id: string; optionText: string; side: string | null }[];
}

/** GET /api/v1/learning/reviews/today: at most `dailyCap` items; `dueTotal` counts every due question. */
export interface ReviewToday {
  dueTotal: number;
  dailyCap: number;
  items: ReviewItem[];
}

/** POST /api/v1/learning/reviews/{id}/attempts */
export interface ReviewAnswer {
  correct: boolean;
  score: number;
  /** The key in the quiz session's format; null when the question can no longer be read. */
  correctAnswer: string | null;
  explanation: string | null;
  box: number;
  /** The next review day (Vietnam time, ISO date); null once graduated. */
  nextDueOn: string | null;
  graduated: boolean;
}
