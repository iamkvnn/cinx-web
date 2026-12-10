import { useTranslation } from "react-i18next";
import { holdsPlan, useMySubscription, usePlans } from "@/features/plans";
import type { CourseResponse, PublishedPlan } from "@/shared/types";
import { localeOf } from "@/shared/i18n";

const CATALOG_ACCESS = "learning.subscription-catalog.access";

/** The course is in the plan catalog: whether the viewer's own plan opens it, and the name of a plan that does. */
export interface CoursePlanAccess {
  held: boolean;
  planName: string;
}

const opensCatalog = (plan: PublishedPlan | undefined) => Boolean(plan?.features.some((f) => f.key === CATALOG_ACCESS && f.enabled));

/**
 * Whether a course in the plan catalog (`isInSubscription`) is open to the viewer through their plan, and which plan
 * opens it. Learning grants that access from the same feature key (`CourseAccessService`). Null for a course outside it.
 */
export function useCoursePlanAccess(course: CourseResponse | null, signedIn: boolean): CoursePlanAccess | null {
  const { i18n } = useTranslation();
  const inCatalog = Boolean(course?.isInSubscription);
  const plans = usePlans(localeOf(i18n.language), inCatalog);
  const me = useMySubscription(signedIn && inCatalog, false);
  if (!inCatalog || !plans.data) return null;
  const subscription = me.data;
  const mine = holdsPlan(subscription) ? plans.data.find((p) => p.code === subscription.planCode) : undefined;
  if (mine && opensCatalog(mine)) return { held: true, planName: mine.name };
  const offer = plans.data.find((p) => p.purchasable && opensCatalog(p));
  return offer ? { held: false, planName: offer.name } : null;
}
