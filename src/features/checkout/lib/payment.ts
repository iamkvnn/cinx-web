import type { PaymentProvider } from "@/shared/types";

/** The three tiles on the payment picker; each is one gateway behind the order's payment link. */
export type PaymentMethod = "vnpay" | "momo" | "card";

export const PROVIDER_OF: Record<PaymentMethod, PaymentProvider> = {
  vnpay: "VNPAY",
  momo: "MOMO",
  card: "STRIPE",
};

/** The choice made at checkout travels to the order page as ?method=; anything else falls back to VNPay. */
export function methodFromParam(value: string | null): PaymentMethod {
  return value === "momo" || value === "card" ? value : "vnpay";
}
