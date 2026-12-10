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

export type CourseSearchSort = "relevance" | "rating" | "popular" | "newest" | "priceAsc" | "priceDesc";

/** GET /api/v1/recommendations/search: hybrid (semantic + keyword) search, open to guests. */
export interface CourseSearchParams {
  query: string;
  categoryId?: string;
  minRating?: number;
  minPrice?: number;
  maxPrice?: number;
  hasCertificate?: boolean;
  onSale?: boolean;
  sort?: CourseSearchSort;
  /** 1-24; the server's default is 5. */
  limit?: number;
}

/** One hit, with the catalog fields recommendation keeps (enough for a course card). */
export interface CourseSearchResult {
  courseId: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  instructorId: string | null;
  instructorName: string | null;
  rating: number | null;
  enrollmentCount: number | null;
  price: number | null;
  discountedPrice: number | null;
  duration: number | null;
  hasCertificate: boolean;
  certificateTitle: string | null;
  isInSubscription: boolean;
  imageUrls: string[];
  rank: number;
  reasonCode: "MATCHES_QUERY" | "MATCHES_FILTERS";
  scoreBand: "HIGH" | "MEDIUM" | "LOW";
  rankerVersion: string;
}

export interface CourseSearchResponse {
  query: string;
  /** False when nothing matched the words and the results only satisfy the filters. */
  topicMatched: boolean;
  categoryName: string | null;
  results: CourseSearchResult[];
}
