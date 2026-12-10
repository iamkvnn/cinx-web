import { Cookie, FileText, Receipt, Scale, ShieldCheck, type LucideIcon } from "lucide-react";
import type { PolicySummaryResponse } from "@/shared/types";

/** One icon per policy type, wherever a policy is listed. */
export const POLICY_ICONS: Record<NonNullable<PolicySummaryResponse["policyType"]>, LucideIcon> = {
  TERMS: FileText,
  PRIVACY: ShieldCheck,
  REFUND: Receipt,
  COOKIE: Cookie,
  GENERAL: Scale,
};

export function policyIcon(type: PolicySummaryResponse["policyType"]): LucideIcon {
  return POLICY_ICONS[type ?? "GENERAL"] ?? FileText;
}
