import { useMemo, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth";
import { CartApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { useToastStore } from "@/shared/stores/toast-store";
import { CourseCardActionsProvider, type CourseCardActions } from "@/shared/ui/learn/CourseCard";
import { addToCartFailure, cartItemsQuery, ownedCourseIdsQuery, wishlistItemsQuery } from "@/shared/api/commerce-queries";

/**
 * Gives every `CourseCard` below it the cart and wishlist actions of its right-click menu and hover preview.
 * Mount once above the cards; without it they offer only "open" and "share".
 */
export function CourseCardActions({ children }: { children: ReactNode }) {
  const { t } = useTranslation(["common", "cart"]);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const signedIn = useAuthStore((s) => s.status === "authenticated");

  const owned = useQuery({
    ...ownedCourseIdsQuery,
    enabled: signedIn,
  });
  const cart = useQuery({
    ...cartItemsQuery,
    enabled: signedIn,
  });
  const wishlist = useQuery({
    ...wishlistItemsQuery,
    enabled: signedIn,
  });

  const value = useMemo<CourseCardActions>(() => {
    const toLogin = () => navigate(`/login?returnUrl=${encodeURIComponent(location.pathname + location.search)}`);
    const wishedIds = new Set((wishlist.data ?? []).map((w) => w.courseId));
    const cartIds = new Set((cart.data ?? []).map((l) => l.courseId));
    return {
      canAdd: (course) => Boolean(course.id) && !owned.data?.has(course.id!) && !cartIds.has(course.id!),
      owned: (course) => Boolean(course.id && owned.data?.has(course.id)),
      inCart: (course) => Boolean(course.id && cartIds.has(course.id)),
      wished: (course) => Boolean(course.id && wishedIds.has(course.id)),
      async addToCart(course) {
        if (!signedIn) return toLogin();
        try {
          await CartApi.addToCart(course.id!);
          addToast(t("common:toast.addedToCart"), "success");
          await queryClient.invalidateQueries({ queryKey: ["cart"] });
        } catch (error) {
          const failure = addToCartFailure(error);
          if (failure.toast) addToast(t(failure.toast.key), failure.toast.tone);
          else addToast(t("common:toast.addedToCart"), "success");
        }
      },
      async toggleWish(course) {
        if (!signedIn) return toLogin();
        try {
          if (wishedIds.has(course.id!)) await WishlistApi.removeFromWishlist(course.id!);
          else await WishlistApi.addToWishlist(course.id!);
          await queryClient.invalidateQueries({ queryKey: ["wishlist"] });
        } catch {
          addToast(t("cart:toast.failed"), "error");
        }
      },
    };
  }, [addToast, cart.data, location.pathname, location.search, navigate, owned.data, queryClient, signedIn, t, wishlist.data]);

  return <CourseCardActionsProvider value={value}>{children}</CourseCardActionsProvider>;
}
