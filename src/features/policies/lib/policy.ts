import i18n, { localeOf } from "@/shared/i18n";
import type { PolicySectionResponse, PolicySummaryResponse } from "@/shared/types";

/** dd/MM/yyyy in vi, MM/dd/yyyy in en; "--" when the API gave no date. */
export function formatPolicyDate(value?: string) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleDateString(localeOf(i18n.language), { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** One policy per slug, keeping the first (the API orders by displayOrder). Rows without a slug cannot be opened. */
export function publishedPolicies(list: PolicySummaryResponse[] = []) {
  const seen = new Set<string>();
  return list.filter((policy) => {
    if (policy.status !== "PUBLISHED" || !policy.slug || seen.has(policy.slug)) return false;
    seen.add(policy.slug);
    return true;
  });
}

export interface ReadableSection {
  anchor: string;
  heading: string;
  bodyMarkdown: string;
}

/** Sections in reading order with a heading and a unique anchor each (`section-<n>` when the API has none or repeats one). */
export function readableSections(sections: PolicySectionResponse[] = [], fallbackHeading: (n: number) => string): ReadableSection[] {
  const used = new Set<string>();
  return [...sections]
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
    .map((section, index) => {
      let anchor = section.anchor?.trim() || `section-${index + 1}`;
      if (used.has(anchor)) anchor = `section-${index + 1}`;
      used.add(anchor);
      return { anchor, heading: section.heading?.trim() || fallbackHeading(index + 1), bodyMarkdown: section.bodyMarkdown ?? "" };
    });
}

/** The slug to open for a footer link: the first published policy of that type, else the list page. */
export function policyPath(list: PolicySummaryResponse[] | undefined, type: NonNullable<PolicySummaryResponse["policyType"]>) {
  const found = publishedPolicies(list).find((policy) => policy.policyType === type);
  return found ? `/policies/${found.slug}` : "/policies";
}

/** A policy published within the last 45 days of `now` is marked as recently updated. */
export function isFresh(publishedAt: string | undefined, now = Date.now()) {
  const at = publishedAt ? new Date(publishedAt).getTime() : Number.NaN;
  return Number.isFinite(at) && now - at < 45 * 86_400_000;
}
