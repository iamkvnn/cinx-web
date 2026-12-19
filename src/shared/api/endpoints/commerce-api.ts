import { apiClient } from "@/shared/api/client";
import { idempotencyHeaders } from "@/shared/api/idempotency";
import { fetchCoursesById } from "./enrollment-api";
import type { ApiResponse, CartItemResponse, CartLine, CheckoutRequest, CreatePaymentRequest, InstructorRevenueReport, OrderResponse, PaymentLinkResponse, PaymentProvider, VoucherPreviewResponse, WishlistItemResponse, PaginatedApiResponse } from "@/shared/types";

export const CartApi = {
  getCart(): Promise<ApiResponse<CartItemResponse[]>> {
    return apiClient.get("/api/v1/cart");
  },
  /** Cart items with their course records, for screens that show images and instructors. */
  async getCartLines(): Promise<CartLine[]> {
    const items = (await CartApi.getCart()).data ?? [];
    const courses = await fetchCoursesById(items.map((i) => i.courseId)).catch(() => new Map());
    return items.map((item) => ({ ...item, course: courses.get(item.courseId) }));
  },
  addToCart(courseId: string): Promise<ApiResponse<CartItemResponse>> {
    return apiClient.post("/api/v1/cart", { courseId });
  },
  /** Keyed by course, not by cart item. */
  removeFromCart(courseId: string): Promise<ApiResponse<void>> {
    return apiClient.delete(`/api/v1/cart/${courseId}`);
  },
};

export const WishlistApi = {
  getWishlist(): Promise<ApiResponse<WishlistItemResponse[]>> {
    return apiClient.get("/api/v1/wishlist");
  },
  addToWishlist(courseId: string): Promise<ApiResponse<WishlistItemResponse>> {
    return apiClient.post("/api/v1/wishlist", { courseId });
  },
  removeFromWishlist(courseId: string): Promise<ApiResponse<void>> {
    return apiClient.delete(`/api/v1/wishlist/${courseId}`);
  },
};

export const OrderApi = {
  /** Checks out the whole cart, or only `body.courseIds` when named. Reuse the same key when retrying the same checkout. */
  checkout(body: CheckoutRequest, idempotencyKey: string): Promise<ApiResponse<OrderResponse>> {
    return apiClient.post("/api/v1/orders", body, { headers: idempotencyHeaders(idempotencyKey) });
  },
  /** One page, newest first; `page` counts from 0 and `size` is held to 100 by the server. */
  getOrders(params: { page: number; size: number }): Promise<PaginatedApiResponse<OrderResponse>> {
    return apiClient.get("/api/v1/orders", { params });
  },
  getOrder(orderId: string, options?: { signal?: AbortSignal }): Promise<ApiResponse<OrderResponse>> {
    return apiClient.get(`/api/v1/orders/${orderId}`, { signal: options?.signal });
  },
  /** Only my own PENDING order; the voucher use stays consumed. */
  cancel(orderId: string): Promise<ApiResponse<OrderResponse>> {
    return apiClient.post(`/api/v1/orders/${orderId}/cancel`);
  },
  /** A payment link for my own PENDING order; the order turns PAID only when the gateway's signed webhook arrives. */
  createPayment(orderId: string, provider: PaymentProvider): Promise<ApiResponse<PaymentLinkResponse>> {
    const body: CreatePaymentRequest = { provider };
    return apiClient.post(`/api/v1/orders/${orderId}/payments`, body);
  },
};

export const InstructorRevenueApi = {
  /** from/to inclusive dates (Asia/Ho_Chi_Minh days), at most 400 days; groupBy is DAY only this round. */
  getRevenue(
    params: { from: string; to: string; courseId?: string; groupBy?: "DAY" },
    options?: { signal?: AbortSignal },
  ): Promise<ApiResponse<InstructorRevenueReport>> {
    return apiClient.get("/api/v1/orders/instructor/revenue", { params: { groupBy: "DAY", ...params }, signal: options?.signal });
  },
};

export const VoucherApi = {
  /** Against the whole cart, or only `courseIds` when named. */
  preview(code: string, courseIds?: string[]): Promise<ApiResponse<VoucherPreviewResponse>> {
    const query = courseIds?.length ? `?courseIds=${courseIds.map(encodeURIComponent).join(",")}` : "";
    return apiClient.get(`/api/v1/vouchers/${encodeURIComponent(code.trim())}/preview${query}`);
  },
};
