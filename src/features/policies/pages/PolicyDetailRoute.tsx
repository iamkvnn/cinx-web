import { useEffect, useMemo, useState } from "react";
import { ChevronRight, FileText, RefreshCw, SearchX, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useParams } from "react-router";
import { toApiError } from "@/shared/api/errors";
import { usePageTitle } from "@/shared/components/PageTitle";
import { cn } from "@/shared/lib/utils";
import { Markdown } from "@/shared/ui/Markdown";
import { StateCard } from "@/shared/ui/learn/StateCard";
import { usePolicies, usePolicy } from "../api/queries";
import { PolicyReadBar } from "../components/PolicyReadBar";
import { PolicyFacts, PolicyOthers } from "../components/PolicySide";
import { PolicyShell, policyGhostLink, policyPrimaryButton } from "../components/PolicyShell";
import { PolicyReadSkeleton } from "../components/PolicySkeleton";
import { PolicyToc } from "../components/PolicyToc";
import { formatPolicyDate, publishedPolicies, readableSections } from "../lib/policy";
import { useReading } from "../lib/use-reading";

const proseClass =
  "max-w-[68ch] font-medium text-fg [&_li]:leading-[1.78] [&_ol]:text-base [&_p]:text-base [&_p]:leading-[1.78] [&_p]:text-fg [&_ul]:text-base [&_ul]:marker:text-brand";

/**
 * /policies/:slug, public. From lg: contents on the left, the text in the middle, the version facts and the other policies on
 * the right. Below lg: the title first, then a bar sticking under the nav with the section in view and the contents in a
 * sheet. The contents and the facts read only the policy; "other policies" waits for its own query.
 */
export function PolicyDetailRoute() {
  const { slug = "" } = useParams();
  const { hash } = useLocation();
  const { t } = useTranslation("policies");
  const policy = usePolicy(slug);
  const list = usePolicies();

  const data = policy.data ?? null;
  const sections = useMemo(() => readableSections(data?.sections, (n) => t("read.sectionFallback", { n })), [data, t]);
  usePageTitle(data?.title ? t("readTitle", { title: data.title }) : undefined);
  const [article, setArticle] = useState<HTMLElement | null>(null);
  const anchors = useMemo(() => sections.map((section) => section.anchor), [sections]);
  const reading = useReading(anchors, article);

  // A fragment in the URL can only be scrolled to once the text is on the page
  useEffect(() => {
    if (!data) return;
    const id = decodeURIComponent(hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    // run on a new policy, not on every hash change (the browser scrolls for those)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.slug]);

  const notFound = (policy.isError && toApiError(policy.error)?.status === 404) || (policy.isSuccess && (!data || (data.status && data.status !== "PUBLISHED")));
  const others = publishedPolicies(list.data).filter((item) => item.slug !== slug);

  if (policy.isPending) {
    return <PolicyShell><PolicyReadSkeleton /></PolicyShell>;
  }

  if (notFound) {
    return (
      <PolicyShell>
        <main className="mx-auto max-w-[1600px] px-8 py-20">
          <StateCard
            icon={<SearchX />}
            title={t("read.notFoundTitle")}
            text={t("read.notFoundText")}
            actions={<Link to="/policies" className={policyPrimaryButton}>{t("read.seeAll")}</Link>}
          />
        </main>
      </PolicyShell>
    );
  }

  if (policy.isError || !data) {
    return (
      <PolicyShell>
        <main className="mx-auto max-w-[1600px] px-8 py-20">
          <StateCard
            tone="error"
            icon={<WifiOff />}
            title={t("read.errorTitle")}
            text={t("errorText")}
            actions={
              <>
                <button type="button" onClick={() => void policy.refetch()} className={policyPrimaryButton}><RefreshCw className="size-4" aria-hidden />{t("retry")}</button>
                <Link to="/policies" className={policyGhostLink}>{t("read.seeAll")}</Link>
              </>
            }
          />
        </main>
      </PolicyShell>
    );
  }

  const crumbs = (
    <nav aria-label={t("read.breadcrumbLabel")} className="mb-[18px] mt-[22px] flex items-center gap-1.5 text-[13.5px] font-semibold text-fg-muted">
      <Link to="/policies" className="inline-flex min-h-6 items-center hover:text-brand">{t("read.breadcrumb")}</Link>
      <ChevronRight aria-hidden className="size-3.5 text-fg-subtle" />
      <b className="font-bold text-fg">{data.title}</b>
    </nav>
  );
  const title = (
    <>
      <h1 className="m-0 mb-3 text-[38px] font-extrabold leading-[1.15] tracking-[-0.03em] max-sm:text-[30px]">{data.title}</h1>
      {data.summary ? <p className="m-0 mb-[18px] max-w-[62ch] text-[17px] leading-relaxed text-fg-muted">{data.summary}</p> : null}
    </>
  );
  const factsLine = (className?: string) => (
    <p className={cn("m-0 flex flex-wrap gap-x-[18px] gap-y-1.5 text-sm font-semibold text-fg-muted", className)}>
      <span>{t("read.effectiveFrom")} <b className="font-extrabold text-fg">{formatPolicyDate(data.effectiveAt)}</b></span>
      <span>{t("read.updated")} <b className="font-extrabold text-fg">{formatPolicyDate(data.publishedAt)}</b></span>
      <span>{t("read.version")} <b className="font-extrabold text-fg">{data.versionNumber ?? "--"}</b></span>
    </p>
  );
  const text = (
    <>
      {sections.length > 0 ? (
        sections.map((section, index) => (
          <section key={section.anchor} id={section.anchor} tabIndex={-1} className="scroll-mt-[90px] pt-[26px] outline-none">
            <h2 className="m-0 mb-3 text-2xl font-extrabold leading-[1.3] tracking-[-0.02em]">
              <span className="mr-2.5 tabular-nums text-brand">{index + 1}.</span>
              {section.heading}
            </h2>
            <div className={proseClass}><Markdown text={section.bodyMarkdown} /></div>
          </section>
        ))
      ) : (
        <StateCard icon={<FileText />} title={t("read.emptyTitle")} text={t("read.emptyText")} className="py-12" />
      )}
    </>
  );

  return (
    <PolicyShell>
      <main className="mx-auto max-w-[1600px] px-8 pb-4 max-sm:px-4">
        {crumbs}
        <div className="grid grid-cols-[250px_minmax(0,1fr)_300px] items-start gap-12 max-lg:grid-cols-1 max-lg:gap-6">
          <aside className="sticky top-[88px] max-lg:hidden">{sections.length > 0 ? <PolicyToc key={data.slug} sections={sections} /> : null}</aside>
          <article ref={setArticle}>
            {title}
            {factsLine("lg:hidden")}
            <hr className="mb-2 mt-8 h-px border-0 bg-line max-lg:mb-0 max-lg:mt-6" />
            <PolicyReadBar sections={sections} active={reading.active} progress={reading.progress} />
            {text}
          </article>
          <aside className="sticky top-[88px] grid gap-3.5 max-lg:static">
            <div className="max-lg:hidden"><PolicyFacts policy={data} /></div>
            <PolicyOthers policies={others} loading={list.isPending} />
          </aside>
        </div>
      </main>
    </PolicyShell>
  );
}
