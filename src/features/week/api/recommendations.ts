import { useQuery, type QueryClient } from "@tanstack/react-query";
import { RecommendationApi } from "@/shared/api/endpoints/recommendation-api";
import type { CourseResponse, LearningGoal } from "@/shared/types";
import type { RecommendationReason, RecommendedCard } from "@/shared/types/course-recommendation";

export interface RecommendedCourse {
  course: CourseResponse;
  reasonCode: RecommendationReason;
  /** Title of the course a SIMILAR_TO_* pick resembles, when it could be loaded. */
  basedOnTitle?: string;
  /** The goal the learner picked the topic for, on a MATCHES_CATEGORY pick. */
  goal?: LearningGoal;
  recommendationId: string;
  rankerVersion: string;
}

export interface RecommendedSlate {
  items: RecommendedCourse[];
  /** Dismissed earlier in this session: left out when the row mounts again from cache. */
  hidden: string[];
}

export const RECOMMENDATIONS_KEY = ["recommendations", "me"] as const;
const SHOWN = 4;

/** The slate, ordered by rank; each pick carries its own card, so no second call is needed. */
async function loadRecommendations(signal?: AbortSignal): Promise<RecommendedSlate> {
  const slate = await RecommendationApi.getMine(SHOWN, signal);
  const picks = [...(slate.recommendations ?? [])].sort((a, b) => a.rank - b.rank);
  const items = picks.flatMap((p) => (p.course ? [{
    course: toCourse(p.courseId, p.course),
    reasonCode: p.reasonCode,
    basedOnTitle: p.basedOnTitle,
    goal: p.goal,
    recommendationId: p.recommendationId,
    rankerVersion: p.rankerVersion,
  }] : []));
  return { items, hidden: [] };
}

function toCourse(id: string, card: RecommendedCard): CourseResponse {
  return {
    id,
    title: card.title,
    category: card.categoryId ? { id: card.categoryId, name: card.categoryName ?? undefined } : undefined,
    instructor: card.instructorId ? { id: card.instructorId, name: card.instructorName ?? undefined } : undefined,
    images: card.imageUrls.map((imageUrl) => ({ imageUrl })),
    price: card.price ?? undefined,
    discountedPrice: card.discountedPrice ?? undefined,
    rating: card.rating ?? undefined,
    enrollmentCount: card.enrollmentCount ?? undefined,
    hasCertificate: card.hasCertificate,
    isInSubscription: card.isInSubscription,
    status: "PUBLISHED",
  };
}

/** Each `/me` call stores a slate, so the row reads it once and keeps it; a dismissal never refetches. */
export function useRecommendations() {
  return useQuery({
    queryKey: RECOMMENDATIONS_KEY,
    queryFn: ({ signal }) => loadRecommendations(signal),
    staleTime: 30 * 60_000,
    gcTime: 30 * 60_000,
    retry: false,
  });
}

export function setRecommendationHidden(queryClient: QueryClient, courseId: string, hidden: boolean) {
  queryClient.setQueryData<RecommendedSlate>(RECOMMENDATIONS_KEY, (slate) =>
    slate && {
      ...slate,
      hidden: hidden ? [...new Set([...slate.hidden, courseId])] : slate.hidden.filter((id) => id !== courseId),
    },
  );
}
