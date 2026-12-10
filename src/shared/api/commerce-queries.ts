import { queryOptions } from "@tanstack/react-query";
import { CartApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { EnrollmentApi } from "@/shared/api/endpoints/enrollment-api";
import { toApiError } from "@/shared/api/errors";

/** The cart's plain items. The header badge, the course cards and the course page all read this one entry. */
export const cartItemsQuery = queryOptions({
  queryKey: ["cart", "items"] as const,
  queryFn: async () => (await CartApi.getCart()).data ?? [],
  retry: false,
});

/** The wishlist's plain items, shared the same way. */
export const wishlistItemsQuery = queryOptions({
  queryKey: ["wishlist", "items"] as const,
  queryFn: async () => (await WishlistApi.getWishlist()).data ?? [],
  retry: false,
});

/** The ids of the courses the signed-in learner holds. */
export const ownedCourseIdsQuery = queryOptions({
  queryKey: ["enrollments", "ids"] as const,
  queryFn: async () => new Set(((await EnrollmentApi.getEnrollments()).data ?? []).map((e) => e.courseId)),
  retry: false,
});

export interface AddToCartFailure {
  /** True when the course is in the cart anyway: the server said it already was. */
  added: boolean;
  /** The toast to show for a failure, null when it counts as added. */
  toast: { key: "cart:toast.owned" | "cart:toast.stopped" | "common:toast.addToCartFailed"; tone: "info" | "error" } | null;
}

/** What a failed add-to-cart means: already in the cart counts as added, an owned or stopped course says so. */
export function addToCartFailure(error: unknown): AddToCartFailure {
  const apiError = toApiError(error);
  if (apiError?.code === "COURSE_ALREADY_OWNED") return { added: false, toast: { key: "cart:toast.owned", tone: "info" } };
  if (apiError?.status === 409) return { added: true, toast: null };
  if (apiError?.code === "COURSE_UNAVAILABLE_FOR_PURCHASE") return { added: false, toast: { key: "cart:toast.stopped", tone: "error" } };
  return { added: false, toast: { key: "common:toast.addToCartFailed", tone: "error" } };
}
