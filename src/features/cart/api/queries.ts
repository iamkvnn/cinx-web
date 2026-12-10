import { useQuery } from "@tanstack/react-query";
import { cartItemsQuery, wishlistItemsQuery } from "@/shared/api/commerce-queries";
import { useAuthStore } from "@/features/auth";

/** Header badge counts; zero for anonymous visitors. They read the same cache entries as the course cards. */
export function useNavCounts() {
  const signedIn = useAuthStore((s) => s.status === "authenticated");
  const cart = useQuery({ ...cartItemsQuery, enabled: signedIn, select: (items) => items.length });
  const wishlist = useQuery({ ...wishlistItemsQuery, enabled: signedIn, select: (items) => items.length });
  return { cartCount: cart.data ?? 0, wishlistCount: wishlist.data ?? 0 };
}
