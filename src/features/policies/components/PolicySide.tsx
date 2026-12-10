import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { PolicyDetailResponse, PolicySummaryResponse } from "@/shared/types";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { formatPolicyDate } from "../lib/policy";
import { PolicyTypeIcon } from "./PolicyTypeIcon";

const card = "rounded-2xl bg-surface p-[18px] shadow-[0_0_0_1px_var(--color-line)]";
const cardTitle = "mb-3 text-xs font-extrabold tracking-[0.06em] text-fg-subtle";

/** The facts of the version being read: when it takes effect, when it was published, which version. */
export function PolicyFacts({ policy }: { policy: PolicyDetailResponse }) {
  const { t } = useTranslation("policies");
  const rows = [
    [t("read.effectiveFrom"), formatPolicyDate(policy.effectiveAt)],
    [t("read.updatedAt"), formatPolicyDate(policy.publishedAt)],
    [t("read.version"), policy.versionNumber ?? "--"],
  ];
  return (
    <section className={card}>
      <h2 className={cardTitle}>{t("read.facts")}</h2>
      <dl className="m-0 grid gap-3.5">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-[3px]">
            <dt className="text-[13px] font-semibold text-fg-muted">{label}</dt>
            <dd className="m-0 text-base font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface PolicyOthersProps {
  policies: PolicySummaryResponse[];
  loading?: boolean;
}

/** The other published policies. Hidden when there are none and nothing is loading. */
export function PolicyOthers({ policies, loading = false }: PolicyOthersProps) {
  const { t } = useTranslation("policies");
  if (!loading && policies.length === 0) return null;
  return (
    <section className={card}>
      <h2 className={cardTitle}>{t("read.others")}</h2>
      {loading ? (
        <div className="grid gap-3.5">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[18px] w-full" />)}
        </div>
      ) : (
        <nav aria-label={t("read.othersLabel")} className="-mx-2 grid gap-0.5">
          {policies.map((policy) => {
            return (
              <Link key={policy.slug} to={`/policies/${policy.slug}`} className="flex items-center gap-2.5 rounded-[10px] px-2 py-2.5 text-sm font-bold leading-snug hover:bg-soft">
                <PolicyTypeIcon type={policy.policyType} className="size-[18px] shrink-0 text-brand" />
                {policy.title}
                <ChevronRight aria-hidden className="ml-auto size-[15px] shrink-0 text-fg-subtle" />
              </Link>
            );
          })}
        </nav>
      )}
    </section>
  );
}
