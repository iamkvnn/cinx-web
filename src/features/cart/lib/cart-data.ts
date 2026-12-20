import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { CartApi, VoucherApi, WishlistApi } from "@/shared/api/endpoints/commerce-api";
import { fetchCoursesById } from "@/shared/api/endpoints/enrollment-api";
import { toApiError } from "@/shared/api/errors";
import { newIdempotencyKey } from "@/shared/api/idempotency";
import { useToastStore } from "@/shared/stores/toast-store";
import type { CartLine, CourseResponse, WishlistItemResponse } from "@/shared/types";
import { coursePricing } from "@/shared/lib/course-pricing";
import { useCurrentUser } from "@/features/profile/api/queries";

// ["cart", …] also covers the plain items the nav badge and the course cards read (["cart", "items"]); the wishlist
// lines have their own key because those readers keep plain wishlist items under ["wishlist", "items"]
export const cartKeys = {
  lines: ["cart", "lines"] as const,
  voucher: (code: string, signature: string) => ["cart", "voucher", code, signature] as const,
  wishlist: ["wishlist", "lines"] as const,
};

export type WishLine = WishlistItemResponse & { course?: CourseResponse };

export function useCartLines() {
  return useQuery({ queryKey: cartKeys.lines, queryFn: CartApi.getCartLines });
}

export function useWishlistLines() {
  return useQuery({
    queryKey: cartKeys.wishlist,
    queryFn: async (): Promise<WishLine[]> => {
      const items = (await WishlistApi.getWishlist()).data ?? [];
      const courses = await fetchCoursesById(items.map((i) => i.courseId)).catch(() => new Map<string, CourseResponse>());
      return items.map((item) => ({ ...item, course: courses.get(item.courseId) }));
    },
    retry: false,
  });
}

/** The cart's identity for the voucher check and the checkout key: its course ids. */
export function cartSignature(lines: CartLine[]) {
  return lines.map((l) => l.courseId).sort((a, b) => a.localeCompare(b)).join(",");
}

/** The voucher preview, re-checked whenever the chosen courses change; `courseIds` left out means the whole cart. */
export function useVoucherPreview(code: string | null, signature: string, courseIds?: string[]) {
  return useQuery({
    queryKey: cartKeys.voucher(code ?? "", signature),
    queryFn: async () => (await VoucherApi.preview(code!, courseIds)).data ?? null,
    enabled: Boolean(code) && signature.length > 0,
    retry: false,
  });
}

/** One stored choice per account, so another sign-in in the same tab never inherits it. */
const selectionKey = (userId?: string) => `cinx.cart.selected.${userId ?? "anon"}`;

function readSelection(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * The cart courses the learner ticked to buy. Nothing is ticked at first; only a line on sale and not yet owned can be.
 * Kept in this tab per account, so a trip to checkout and back keeps the choice; once the cart has loaded, a course that
 * left it is forgotten, so adding it again later does not tick it on its own.
 */
export function useCartSelection(lines: CartLine[], loaded = true) {
  const userId = useCurrentUser().data?.userId;
  const key = selectionKey(userId);
  const [state, setState] = useState(() => ({ key, ids: readSelection(key) }));
  const stored = state.key === key ? state.ids : readSelection(key);
  const buyable = lines.filter((l) => l.sellable && !l.owned).map((l) => l.courseId);
  const selected = new Set(buyable.filter((id) => stored.includes(id)));

  function commit(next: string[]) {
    setState({ key, ids: next });
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      // storage blocked: the choice lasts as long as this page
    }
  }

  useEffect(() => {
    if (!loaded) return;
    const inCart = new Set(lines.map((l) => l.courseId));
    if (stored.some((id) => !inCart.has(id))) commit(stored.filter((id) => inCart.has(id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, lines]);

  return {
    selected,
    buyable,
    toggle: (courseId: string) => commit(selected.has(courseId) ? [...selected].filter((id) => id !== courseId) : [...selected, courseId]),
    setAll: (on: boolean) => commit(on ? buyable : []),
  };
}

/** Ticks exactly these courses in the cart page (the store `useCartSelection` reads), so checkout opens on them. */
export function selectInCart(courseIds: string[], userId?: string) {
  try {
    sessionStorage.setItem(selectionKey(userId), JSON.stringify(courseIds));
  } catch {
    // storage blocked: the cart opens with nothing ticked
  }
}

/**
 * Puts the courses a learner wants to pay for in the cart and ticks them: the ones already there are left alone, an owned one
 * (409) is skipped, and a course that cannot be bought is reported in `failed`.
 */
export function useBuyCourses() {
  const queryClient = useQueryClient();
  const userId = useCurrentUser().data?.userId;
  return async (courseIds: string[], inCart: Set<string>): Promise<{ failed: string[] }> => {
    const failed: string[] = [];
    for (const id of courseIds) {
      if (inCart.has(id)) continue;
      try {
        await CartApi.addToCart(id);
      } catch (error) {
        if (toApiError(error)?.status !== 409) failed.push(id);
      }
    }
    selectInCart(courseIds.filter((id) => !failed.includes(id)), userId);
    await queryClient.invalidateQueries({ queryKey: ["cart"] });
    return { failed };
  };
}

/** The price a line is sold at, and the course's list price when it is higher. */
export function priceOf(line: { price: number | null; course?: CourseResponse }) {
  const price = line.price ?? coursePricing(line.course).effective;
  const list = line.course?.price;
  return { price, was: list != null && list > price ? list : null };
}

export function titleOf(line: { title: string | null; course?: CourseResponse }, fallback: string) {
  return line.title || line.course?.title || fallback;
}

/** One checkout key per cart content, kept across reloads so a retry never creates a second order. */
export function checkoutKey(signature: string) {
  const storageKey = `cinx.checkout.key.${signature}`;
  try {
    const existing = sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const key = newIdempotencyKey();
    sessionStorage.setItem(storageKey, key);
    return key;
  } catch {
    return newIdempotencyKey();
  }
}

export function clearCheckoutKey(signature: string) {
  try {
    sessionStorage.removeItem(`cinx.checkout.key.${signature}`);
  } catch {
    // storage blocked: nothing kept
  }
}

const VOUCHER_CODES = ["VOUCHER_EXPIRED", "VOUCHER_NOT_ACTIVE", "VOUCHER_MIN_PURCHASE_NOT_MET", "VOUCHER_OUT_OF_STOCK", "VOUCHER_INVALID", "COURSE_UNAVAILABLE_FOR_PURCHASE"];

export function isVoucherError(error: unknown) {
  const code = toApiError(error)?.code;
  return Boolean(code && code.startsWith("VOUCHER_"));
}

/** The line under the voucher box for a failed preview or checkout. */
export function voucherMessage(error: unknown, code: string, t: TFunction<"cart">) {
  const apiError = toApiError(error);
  if (apiError?.status === 404) return t("voucher.errors.notFound", { code });
  if (apiError?.code && VOUCHER_CODES.includes(apiError.code)) return t(`voucher.errors.${apiError.code}`, { code });
  return t("voucher.errors.other", { code });
}

/** Cart and wishlist mutations with their toasts; each refreshes the cart, the badge and the wishlist. */
export function useCartActions() {
  const { t } = useTranslation("cart");
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [busy, setBusy] = useState<string | null>(null);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["cart"] }),
      queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
    ]);
  }

  async function run(id: string, work: () => Promise<unknown>) {
    setBusy(id);
    try {
      await work();
      return true;
    } catch {
      addToast(t("toast.failed"), "error");
      return false;
    } finally {
      setBusy(null);
      await refresh();
    }
  }

  /** Adds one course; true when it is (or already was) in the cart. Owned and stopped courses get their own toast. */
  async function add(courseId: string, quiet = false) {
    setBusy(courseId);
    try {
      await CartApi.addToCart(courseId);
      if (!quiet) addToast(t("toast.added"), "success");
      return true;
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError?.status === 409 && apiError.code !== "COURSE_ALREADY_OWNED") return true;
      if (!quiet) {
        addToast(apiError?.code === "COURSE_ALREADY_OWNED" ? t("toast.owned")
          : apiError?.code === "COURSE_UNAVAILABLE_FOR_PURCHASE" ? t("toast.stopped")
          : t("toast.failed"), "error");
      }
      return false;
    } finally {
      setBusy(null);
      if (!quiet) await refresh();
    }
  }

  /** Removes a cart line; `toWishlist` saves the course to the wishlist first (the swipe's "move"). */
  function removeLine(line: CartLine, toWishlist = false) {
    return run(`remove:${line.courseId}`, async () => {
      if (toWishlist) await WishlistApi.addToWishlist(line.courseId).catch((error) => { if (toApiError(error)?.status !== 409) throw error; });
      await CartApi.removeFromCart(line.courseId);
      addToast(toWishlist ? t("toast.wishedMove") : t("toast.removed"), "info");
    });
  }

  function unwish(item: WishLine) {
    return run(`wish:${item.courseId}`, async () => {
      await WishlistApi.removeFromWishlist(item.courseId);
      addToast(t("toast.unwished"), "info");
    });
  }

  return {
    busy,
    refresh,
    add,
    removeLine,
    unwish,
    remove: (courseId: string) => run(`remove:${courseId}`, () => CartApi.removeFromCart(courseId)),
    toggleWish: (courseId: string, wished: boolean) =>
      run(`wish:${courseId}`, () => (wished ? WishlistApi.removeFromWishlist(courseId) : WishlistApi.addToWishlist(courseId))),
  };
}
