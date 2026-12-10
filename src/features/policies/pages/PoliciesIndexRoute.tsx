import { FileText, RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePageTitle } from "@/shared/components/PageTitle";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { usePolicies } from "../api/queries";
import { PolicyShell, policyPrimaryButton } from "../components/PolicyShell";
import { PolicyListSkeleton } from "../components/PolicySkeleton";
import { PolicyRow } from "../components/PolicyRow";
import { publishedPolicies } from "../lib/policy";

/** /policies, public. The heading on the left, the published policies as ruled rows on the right, each led by its type's icon. */
export function PoliciesIndexRoute() {
  const { t } = useTranslation("policies");
  usePageTitle(t("listTitle"));
  const list = usePolicies();
  const policies = publishedPolicies(list.data);

  let body;
  if (list.isPending) {
    body = <PolicyListSkeleton />;
  } else if (list.isError) {
    body = (
      <StateCard
        tone="error"
        icon={<WifiOff />}
        title={t("list.errorTitle")}
        text={t("errorText")}
        actions={<button type="button" onClick={() => void list.refetch()} className={policyPrimaryButton}><RefreshCw className="size-4" aria-hidden />{t("retry")}</button>}
        className="py-16"
      />
    );
  } else if (policies.length === 0) {
    body = <StateCard icon={<FileText />} title={t("list.emptyTitle")} text={t("list.emptyText")} className="py-16" />;
  } else {
    body = (
      <nav aria-label={t("list.label")} className="border-t-[1.5px] border-fg">
        {policies.map((policy, index) => <PolicyRow key={policy.slug} policy={policy} index={index} />)}
      </nav>
    );
  }

  return (
    <PolicyShell>
      <main className="mx-auto grid max-w-[1600px] grid-cols-[360px_minmax(0,1fr)] items-start gap-[72px] px-8 pb-4 pt-16 max-lg:grid-cols-1 max-lg:gap-8 max-lg:pt-10 max-sm:px-4">
        <header className="sticky top-[100px] max-lg:static">
          <h1 className="m-0 mb-3 text-[40px] font-extrabold leading-[1.12] tracking-[-0.035em] max-sm:text-[32px]">{t("list.heading")}</h1>
          <p className="m-0 text-base leading-[1.65] text-fg-muted">{t("list.intro")}</p>
        </header>
        <div>{body}</div>
      </main>
    </PolicyShell>
  );
}
