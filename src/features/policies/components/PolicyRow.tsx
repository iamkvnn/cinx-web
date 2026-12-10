import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { PolicySummaryResponse } from "@/shared/types";
import { formatPolicyDate, isFresh } from "../lib/policy";
import { PolicyTypeIcon } from "./PolicyTypeIcon";

interface PolicyRowProps {
  policy: PolicySummaryResponse;
  index: number;
}

/** One ruled row of /policies: number, the type's icon and title ("Mới cập nhật" when recent), summary, the date it takes effect, an arrow. */
export function PolicyRow({ policy, index }: PolicyRowProps) {
  const { t } = useTranslation("policies");
  return (
    <Link
      to={`/policies/${policy.slug}`}
      className="group grid grid-cols-[56px_minmax(0,1fr)_150px_28px] items-center gap-5 px-2 py-[26px] shadow-[0_1px_0_var(--color-line)] hover:bg-brand-subtle/55 max-md:grid-cols-[40px_minmax(0,1fr)_20px]"
    >
      <span className="text-[15px] font-extrabold tabular-nums text-fg-subtle">{String(index + 1).padStart(2, "0")}</span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-md bg-brand-subtle text-brand"><PolicyTypeIcon type={policy.policyType} className="size-4" /></span>
          <b className="block text-[21px] font-extrabold leading-[1.3] tracking-[-0.01em]">{policy.title}</b>
          {isFresh(policy.publishedAt) ? <span className="rounded-full bg-pop-subtle px-2.5 py-0.5 text-xs font-extrabold text-on-pop">{t("list.fresh")}</span> : null}
        </span>
        {policy.summary ? <span className="mt-1.5 block max-w-[56ch] text-[15px] leading-relaxed text-fg-muted">{policy.summary}</span> : null}
        <span className="mt-2 hidden text-[13.5px] font-semibold text-fg-muted max-md:block">
          {t("list.effectiveFrom")} <b className="font-extrabold text-fg">{formatPolicyDate(policy.effectiveAt)}</b>
        </span>
      </span>
      <span className="text-[13.5px] font-semibold leading-normal text-fg-muted max-md:hidden">
        {t("list.effectiveFrom")}
        <br />
        <b className="font-extrabold text-fg">{formatPolicyDate(policy.effectiveAt)}</b>
      </span>
      <ArrowRight aria-hidden className="size-5 text-fg-subtle group-hover:text-brand" />
    </Link>
  );
}
