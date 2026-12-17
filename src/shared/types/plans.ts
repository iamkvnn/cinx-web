/** Subscription plans (commerce service): the public catalog and the caller's own subscription. */

export interface PlanFeature {
  key: string;
  valueType: "BOOLEAN" | "QUOTA" | "LIMIT";
  enabled: boolean;
  quotaLimit?: number | null;
  quotaUnlimited?: boolean;
  quotaUnit?: string | null;
  resetPolicy?: string | null;
}

export interface PlanOffer {
  offerId: string;
  market: string;
  priceId?: string | null;
  status: string;
  /** Null for a free offer. */
  amount?: number | null;
  currency?: string | null;
  billingInterval?: "MONTH" | "YEAR" | (string & {}) | null;
  intervalCount?: number | null;
}

export interface PublishedPlan {
  code: string;
  productLine: "LEARNING" | "CREATOR" | (string & {});
  version: number;
  defaultLocale: string;
  /** The translated name; the plan code when the plan has no translation. */
  name: string;
  description?: string | null;
  badge?: string | null;
  /** False while billing is off or no provider is configured. */
  purchasable: boolean;
  features: PlanFeature[];
  offers: PlanOffer[];
}

export type SubscriptionBillingStatus = "PENDING" | "TRIALING" | "ACTIVE" | "PAST_DUE" | "GRACE" | "CANCELED" | "ENDED" | "INELIGIBLE";
export type SubscriptionAccessStatus = "PENDING" | "ACTIVE" | "GRACE" | "INELIGIBLE" | "ENDED";

export interface SubscriptionResponse {
  subscriptionId: string;
  planCode: string;
  billingStatus: SubscriptionBillingStatus;
  accessStatus: SubscriptionAccessStatus;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd: boolean;
  entitlementVersion: number;
  /** A plan change the provider applies when the period ends; null or absent when none waits. */
  scheduledChange?: ScheduledChange | null;
}

export interface ScheduledChange {
  planCode: string;
  offerId: string;
  effectiveAt: string;
}

export interface CheckoutSessionResponse {
  commandId: string;
  /** Null for a free offer, which needs no payment page. */
  checkoutUrl?: string | null;
  expiresAt?: string | null;
  status: string;
}

/** GET /api/v1/recommendations/usage: the month's AI assistant requests. */
export interface UsageResponse {
  userId: string;
  featureKey: string;
  period: string;
  periodStart: string;
  periodEnd: string;
  limit: number;
  reserved: number;
  committed: number;
  remaining: number;
}
