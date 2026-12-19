import type { CourseResponse } from "./course";

// Commerce service DTOs as the current cinx backend returns them (commerce/src/main/java/com/cinx/commerce).

export interface CartItemResponse {
  id: string;
  courseId: string;
  /** null when the course projection is missing (then `sellable` is false) */
  title: string | null;
  price: number | null;
  addedAt: string;
  /** false when the course stopped selling; checkout refuses it */
  sellable: boolean;
  /** true when the course is in one of my paid orders; checkout refuses it */
  owned: boolean;
}

/** A cart item joined with its course record (CartApi.getCartLines). */
export type CartLine = CartItemResponse & { course?: CourseResponse };

export interface WishlistItemResponse {
  courseId: string;
  title: string;
  price: number;
  addedAt: string;
}

export type OrderStatus = "PENDING" | "PAID" | "CANCELLED";

export interface OrderItemResponse {
  courseId: string;
  title: string;
  price: number;
}

export interface OrderVoucherResponse {
  code: string;
  type: "FIXED" | "PERCENT";
  value: number;
}

export interface OrderResponse {
  id: string;
  originalAmount: number;
  discountAmount: number;
  totalAmount: number;
  voucher?: OrderVoucherResponse | null;
  status: OrderStatus;
  paidAt?: string | null;
  items: OrderItemResponse[];
  /** null for orders older than V9 that were never paid */
  createdAt?: string | null;
  cancelledAt?: string | null;
}

/** POST /api/v1/orders — always covers the whole cart; requires an Idempotency-Key header. */
export interface CheckoutRequest {
  voucherCode?: string;
  /** The cart courses to buy; absent or empty buys the whole cart. */
  courseIds?: string[];
}

/** GET /api/v1/vouchers/{code}/preview — computed against the caller's current cart. */
export interface VoucherPreviewResponse {
  code: string;
  eligibleSubtotal: number;
  discountAmount: number;
  finalAmount: number;
}

export type PaymentProvider = "STRIPE" | "MOMO" | "VNPAY";

/** POST /api/v1/orders/{orderId}/payments — the gateway the learner picked for a pending order. */
export interface CreatePaymentRequest {
  provider: PaymentProvider;
}

/** Where to send the learner to pay; the link stops working at expiresAt (a live one is reused). */
export interface PaymentLinkResponse {
  paymentUrl: string;
  provider: PaymentProvider;
  expiresAt: string;
}

/**
 * GET /api/v1/orders/instructor/revenue — PAID course order lines owned by the caller.
 * gross = the line after its voucher share, fee = gross × the line's fee snapshot, net = gross − fee.
 */
export interface InstructorRevenueReport {
  gross: number;
  net: number;
  fee: number;
  /** The current config value, used as the label. */
  feePercent: number;
  previousGross: number;
  orders: number;
  /** Every day in the range, zeros included. */
  byDay: { date: string; gross: number; net: number }[];
  byCourse: { courseId: string; title: string; gross: number; net: number; orders: number }[];
}
