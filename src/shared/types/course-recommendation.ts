import type { LearningGoal } from "./user";

/** Why the recommendation service picked a course (`cinx/recommendation`, `/api/v1/recommendations/me`). */
export type RecommendationReason =
  | "MATCHES_CATEGORY"
  | "SIMILAR_TO_ENROLLED"
  | "SIMILAR_TO_SAVED"
  | "SIMILAR_TO_VIEWED"
  | "POPULAR";

export interface RecommendationItem {
  courseId: string;
  /** 1-based position in the slate. */
  rank: number;
  reasonCode: RecommendationReason;
  source: string;
  scoreBand: "HIGH" | "MEDIUM" | "LOW";
  recommendationId: string;
  rankerVersion: string;
  /** The course a SIMILAR_TO_* pick resembles. */
  basedOnCourseId?: string;
  /** The learner's goal, on a pick from the topics they chose with it (P1-06). */
  goal?: LearningGoal;
  /** The card's fields; learning's `/courses/ids` would drop paid courses the learner cannot read yet. */
  course: RecommendedCard;
  basedOnTitle?: string;
}

export interface RecommendedCard {
  title: string;
  categoryId: string | null;
  categoryName: string | null;
  instructorId: string | null;
  instructorName: string | null;
  imageUrls: string[];
  price: number | null;
  discountedPrice: number | null;
  rating: number | null;
  enrollmentCount: number | null;
  hasCertificate: boolean;
  isInSubscription: boolean;
}

export interface MyRecommendations {
  userId: string;
  /** The stored slate; null when nothing was recommended. */
  recommendationId: string | null;
  rankerVersion: string;
  recommendations: RecommendationItem[];
}

export type RecommendationInteractionType = "VIEW" | "CLICK" | "DISMISS" | "UNDISMISS";

export interface RecommendationInteraction {
  courseId: string;
  interactionType: RecommendationInteractionType;
  /** The slate the course was shown in; the server refuses one that does not contain the course. */
  recommendationId?: string;
}
