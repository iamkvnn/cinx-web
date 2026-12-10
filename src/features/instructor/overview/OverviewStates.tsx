import { Link } from "react-router";
import { ArrowRight, CloudOff, Plus, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/shared/ui/learn/Skeleton";
import { btn, panel } from "../ui/classes";

/** ?ovload: the final layout in skeletons. */
export function OverviewSkeleton() {
  return (
    <div aria-busy="true">
      <section className={`${panel} grid grid-cols-4 max-lg:grid-cols-2`}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="grid gap-2.5 px-[18px] py-4">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-6 w-2/5" />
            <Skeleton className="h-2.5 w-3/4" />
          </div>
        ))}
      </section>
      <div className="mt-4 grid grid-cols-[minmax(0,8fr)_minmax(0,4fr)] gap-4 max-xl:grid-cols-1">
        <section className={`${panel} grid gap-3.5 p-4`}>
          <Skeleton className="h-3.5 w-[30%]" />
          <Skeleton className="h-[260px] rounded-[10px]" />
        </section>
        <section className={`${panel} grid content-start gap-3 p-4`}>
          <Skeleton className="h-3.5 w-2/5" />
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9" />)}
        </section>
      </div>
      <section className={`${panel} mt-4 grid gap-3 p-4`}>
        <Skeleton className="h-3.5 w-1/4" />
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-11" />)}
      </section>
    </div>
  );
}

/** ?overr: the learning overview failed; the inbox still works. */
export function OverviewError({ code, at, onRetry }: { code?: string; at: string; onRetry: () => void }) {
  const { t } = useTranslation("studio");
  return (
    <section role="alert" className={`${panel} mt-1 grid justify-items-center gap-2.5 px-6 py-14 text-center`}>
      <CloudOff aria-hidden className="size-9 text-bad" />
      <b className="text-lg font-extrabold">{t("overview.error.title")}</b>
      <p className="m-0 text-[13.5px] font-medium leading-relaxed text-fg-muted">{t("overview.error.text")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRetry} className={btn("ghost")}><RefreshCw aria-hidden />{t("common.retry")}</button>
        <Link to="/instructor/inbox" className={btn("plain")}>{t("overview.error.openInbox")}<ArrowRight aria-hidden /></Link>
      </div>
      <small className="text-[11.5px] font-medium text-fg-subtle">{t("overview.error.code", { code: code ?? "NETWORK_ERROR", at })}</small>
    </section>
  );
}

const STEPS = ["create", "write", "submit", "sell"] as const;

/** ?ovnew: no course yet. */
export function OverviewOnboarding() {
  const { t } = useTranslation("studio");
  return (
    <section className={`${panel} grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-7 p-7 max-lg:grid-cols-1`}>
      <div className="min-w-0">
        <small className="block text-[11px] font-extrabold uppercase tracking-[.08em] text-brand">{t("overview.onboarding.kicker")}</small>
        <h2 className="my-2 text-[22px] font-extrabold leading-tight">{t("overview.onboarding.title")}</h2>
        <p className="m-0 mb-4 text-sm font-medium leading-relaxed text-fg-muted">{t("overview.onboarding.text")}</p>
        <Link to="/instructor/courses/create" className={btn("primary")}><Plus aria-hidden />{t("nav.createCourse")}</Link>
      </div>
      <ol className="m-0 grid min-w-0 list-none grid-cols-2 gap-2.5 p-0 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step} className="grid content-start gap-1.5 rounded-xl p-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
            <span aria-hidden className="grid size-[26px] place-items-center rounded-lg bg-brand-subtle text-[12.5px] font-extrabold text-brand">{i + 1}</span>
            <b className="text-sm font-extrabold leading-snug">{t(`overview.onboarding.steps.${step}.title`)}</b>
            <small className="text-xs font-medium leading-snug text-fg-subtle">{t(`overview.onboarding.steps.${step}.text`)}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}
