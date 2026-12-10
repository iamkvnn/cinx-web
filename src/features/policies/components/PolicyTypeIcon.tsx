import { createElement } from "react";
import type { PolicySummaryResponse } from "@/shared/types";
import { policyIcon } from "../lib/policy-icons";

/** The icon of a policy's type, decorative. */
export function PolicyTypeIcon({ type, className }: { type: PolicySummaryResponse["policyType"]; className?: string }) {
  return createElement(policyIcon(type), { "aria-hidden": true, className });
}
